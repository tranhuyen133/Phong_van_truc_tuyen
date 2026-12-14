import { budgetAlertConfig } from './budget-alert.service.js';

describe('budgetAlertConfig', () => {
  it('production thiếu ADMIN_ALERT_EMAIL → báo lỗi lúc khởi động, có tên biến', () => {
    expect(() => budgetAlertConfig({ NODE_ENV: 'production' }, 20)).toThrow(/ADMIN_ALERT_EMAIL/);
    expect(() => budgetAlertConfig({ NODE_ENV: 'production', ADMIN_ALERT_EMAIL: '   ' }, 20)).toThrow(/ADMIN_ALERT_EMAIL/);
  });

  it('NODE_ENV có khoảng trắng hoặc sai chính tả (" production ", Production) thiếu ADMIN_ALERT_EMAIL → báo lỗi (cùng cách hiểu với env-check)', () => {
    for (const nodeEnv of [' production ', 'Production']) {
      expect(() => budgetAlertConfig({ NODE_ENV: nodeEnv }, 20), nodeEnv).toThrow(/ADMIN_ALERT_EMAIL/);
    }
  });

  it('production có ADMIN_ALERT_EMAIL → dùng nó (bỏ khoảng trắng), giới hạn gửi 30 giây', () => {
    expect(budgetAlertConfig({ NODE_ENV: 'production', ADMIN_ALERT_EMAIL: ' admin@luyen.vn ' }, 20)).toEqual({
      monthlyBudgetUsd: 20,
      adminEmail: 'admin@luyen.vn',
      sendTimeoutMs: 30_000,
    });
  });

  it('dev/test thiếu ADMIN_ALERT_EMAIL → không lỗi, người nhận null', () => {
    expect(budgetAlertConfig({ NODE_ENV: 'development' }, 20).adminEmail).toBeNull();
    expect(budgetAlertConfig({}, 20).adminEmail).toBeNull();
  });
});
