'use server';

import { revalidatePath } from 'next/cache';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { actionResult, AppError, type ActionResult } from '@/lib/data/errors';
import { field, trimmedField } from '@/lib/data/form';
import { isValidLocalPhone, normalizeLocalPhone, toE164 } from '@/lib/phone';
import { getMyContext, signOut as signOutOfSession } from '@/lib/data/session';
import { recordActivity, track, trackFailedSignIn } from '@/lib/data/activity';
import { endSupport } from '@/lib/data/users';
import { RULES_VERSION } from '@/lib/rules';
import { JOIN_AGE, joinAgeOk } from '@/lib/candidate-details';

/**
 * Phone and password, with no OTP.
 *
 * This release does not send an SMS: identity is established by admin review of
 * the birth certificate (spec §3), and the phone number is a self-declared
 * identifier until then. The password exists so an account is not takeable over
 * by anyone who knows the number — without a credential of some kind, an
 * unverified phone is not an identity at all.
 *
 * `accounts.phone_verified_at` stays null to record exactly that. Turning on
 * real OTP later is a config change in supabase/config.toml plus a different
 * call here; no schema change.
 */
const MIN_PASSWORD = 8;

export async function signUpAction(
  _previous: unknown,
  formData: FormData,
): Promise<ActionResult<{ accountId: string }>> {
  return actionResult(async () => {
    const phone = normalizeLocalPhone(field(formData, 'phone'));
    const password = field(formData, 'password');
    const displayName = trimmedField(formData, 'displayName');

    if (!isValidLocalPhone(phone)) {
      throw new AppError('invalid', 'Enter a ten-digit mobile number.', ['phone']);
    }
    // The samaj's age rule, before any password exists (2026-12-06). The
    // database refuses the registration itself too (app.join_age_ok); this
    // only stops an account being made for someone who cannot register.
    if (!joinAgeOk(field(formData, 'dateOfBirth'))) {
      throw new AppError('invalid', `Only boys and girls aged ${JOIN_AGE.min} to ${JOIN_AGE.max} can be registered.`, ['dateOfBirth']);
    }
    if (password.length < MIN_PASSWORD) {
      throw new AppError('invalid', `Use at least ${MIN_PASSWORD} characters.`, ['password']);
    }
    // The bureau's rules are accepted before the account exists, and the
    // version is checked so an old tab cannot agree to wording it never showed.
    if (field(formData, 'rulesVersion') !== RULES_VERSION) {
      throw new AppError('invalid', 'Please read and accept the rules to continue.', ['rules']);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      phone: toE164(phone),
      password,
      options: {
        data: {
          display_name: displayName || null,
          preferred_language: 'gu',
          rules_version: RULES_VERSION,
          rules_accepted_at: new Date().toISOString(),
        },
      },
    });

    if (error) {
      // "already registered" is the one auth error worth naming precisely,
      // because the next step the member should take is different.
      const alreadyRegistered = /already/i.test(error.message);
      throw new AppError(
        alreadyRegistered ? 'conflict' : 'invalid',
        alreadyRegistered ? 'That number already has an account. Sign in instead.' : error.message,
        ['phone'],
      );
    }
    if (!data.user) {
      throw new AppError('unknown', 'Sign-up did not complete. Try again.');
    }

    track('auth.sign_up', { detail: { rules_version: RULES_VERSION } }, supabase);
    revalidatePath('/', 'layout');
    return { accountId: data.user.id };
  });
}

export async function signInAction(
  _previous: unknown,
  formData: FormData,
): Promise<ActionResult<{ accountId: string }>> {
  return actionResult(async () => {
    const phone = normalizeLocalPhone(field(formData, 'phone'));
    const password = field(formData, 'password');

    // No minimum on sign-in. A length rule belongs where the password is
    // chosen; applying it here would lock out any account whose password was
    // set elsewhere — an admin PIN issued by the community, for instance.
    if (!isValidLocalPhone(phone)) {
      throw new AppError('invalid', 'Enter a ten-digit mobile number.', ['phone']);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      phone: toE164(phone),
      password,
    });

    // An admin blocked this account, or switched off a staff account
    // (admin_set_account_status bans the auth user; a family that is only
    // switched off may still sign in). Said plainly, so they call a volunteer
    // instead of retrying a password that is not the problem.
    if (error?.code === 'user_banned') {
      trackFailedSignIn(phone, 'switched_off');
      throw new AppError('forbidden', 'This account is switched off. Please call a samaj volunteer.', ['switched_off']);
    }

    // Only Supabase's own answer for a wrong number or password means that.
    // Anything else (the project switched off over a free-plan limit, as on
    // 12 October 2026; too many tries; no connection) was shown as a wrong
    // password too, and families who had typed theirs right asked volunteers
    // for resets. Say it is the site, and record nothing against the account.
    if (error && error.code !== 'invalid_credentials') {
      console.error('sign-in unavailable', error.status, error.code, error.message);
      throw new AppError('unknown', 'Your password could not be checked just now. Please try again in a few minutes.', ['unavailable']);
    }

    if (error || !data.user) {
      trackFailedSignIn(phone, 'wrong_password');
      // Deliberately the same message for a wrong number and a wrong password,
      // so the form cannot be used to find out which numbers are registered.
      throw new AppError('forbidden', 'That mobile number and password do not match.');
    }

    track('auth.sign_in', {}, supabase);
    revalidatePath('/', 'layout');
    return { accountId: data.user.id };
  });
}

export async function signOutAction(): Promise<ActionResult> {
  return actionResult(async () => {
    // Otherwise the next sign-in would land straight back in the family's
    // account until the session lapsed. First, so the sign-out below is
    // recorded on the superadmin's own timeline rather than the family's.
    if ((await getMyContext()).support) await endSupport();
    // Before, not after: once signed out there is no session to record it with.
    await recordActivity('auth.sign_out');
    await signOutOfSession();
    revalidatePath('/', 'layout');
    return null;
  });
}

/**
 * A signed-in member changes their own password — most often the one an admin
 * set and sent on WhatsApp after they forgot theirs. The current password is
 * checked first, so a phone left unlocked is not enough to take the account
 * over, and every other device is signed out afterwards.
 */
export async function changePasswordAction(input: { current: string; next: string }): Promise<ActionResult> {
  return actionResult(async () => {
    if (input.next.length < MIN_PASSWORD) {
      throw new AppError('invalid', `Use at least ${MIN_PASSWORD} characters.`, ['next']);
    }
    // bcrypt reads at most 72 bytes; refuse rather than silently ignore the rest.
    if (new TextEncoder().encode(input.next).length > 72) {
      throw new AppError('invalid', 'That password is too long.', ['next']);
    }
    if (input.next === input.current) {
      throw new AppError('invalid', 'Choose a password different from the current one.', ['next']);
    }
    // The session is the superadmin's own, so this would change theirs.
    if ((await getMyContext()).support) {
      throw new AppError('forbidden', 'Go back to admin first. A family’s password is reset from User management.');
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.phone) throw new AppError('unauthenticated', 'Sign in to continue.');

    // GoTrue keeps the phone without its plus sign.
    // Only a wrong-password answer blames the password, as in signInAction.
    const { error: wrong } = await supabase.auth.signInWithPassword({ phone: `+${user.phone}`, password: input.current });
    if (wrong?.code === 'invalid_credentials') throw new AppError('forbidden', 'The current password is not right.', ['current']);
    if (wrong) throw new AppError('unknown', wrong.message);

    const { error } = await supabase.auth.updateUser({ password: input.next });
    if (error) throw new AppError('unknown', error.message);

    await supabase.auth.signOut({ scope: 'others' });
    track('account.password_changed', {}, supabase);
    return null;
  });
}
