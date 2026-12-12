import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const sendNotification = vi.fn();
vi.mock('web-push', () => ({ default: { sendNotification } }));

vi.stubEnv('VAPID_PUBLIC_KEY', 'public-test-key');
vi.stubEnv('VAPID_PRIVATE_KEY', 'private-test-key');
const { pushToPhones } = await import('@/lib/push');

const phone = (name: string) => ({ endpoint: `https://push.example/${name}`, p256dh: 'k', auth: 'a' });
const message = { title: 'ગુજરાતી ખત્રી સમાજ', body: 'મીટિંગ', url: '/notifications' };

describe('pushToPhones', () => {
  it('counts the phones that took it and forgets only the ones gone for good', async () => {
    sendNotification
      .mockResolvedValueOnce({ statusCode: 201 })
      .mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }))
      .mockRejectedValueOnce(Object.assign(new Error('not found'), { statusCode: 404 }))
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { statusCode: 503 }));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await pushToPhones([phone('ok'), phone('gone'), phone('lost'), phone('busy')], message);

    expect(result).toEqual({ delivered: 1, gone: ['https://push.example/gone', 'https://push.example/lost'] });
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: 'https://push.example/ok', keys: { p256dh: 'k', auth: 'a' } },
      JSON.stringify(message),
      expect.objectContaining({ vapidDetails: expect.objectContaining({ publicKey: 'public-test-key' }) }),
    );
  });

  it('sends nothing when there are no phones', async () => {
    sendNotification.mockClear();
    expect(await pushToPhones([], message)).toEqual({ delivered: 0, gone: [] });
    expect(sendNotification).not.toHaveBeenCalled();
  });
});
