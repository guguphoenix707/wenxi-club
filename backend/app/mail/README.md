# 目录职责

事务邮件。调用方只依赖 `Mailer`。`TENCENT_SES_SECRET_ID`、`TENCENT_SES_SECRET_KEY`、`TENCENT_SES_REGION`、`TENCENT_SES_TEMPLATE_ID`、`MAIL_FROM` 五项都存在时，用腾讯云 SES 发送触发类模板邮件，模板变量为 `otp`。一项都没有且不是生产环境时写日志。配了一部分，或生产环境没配齐，发送会失败。
