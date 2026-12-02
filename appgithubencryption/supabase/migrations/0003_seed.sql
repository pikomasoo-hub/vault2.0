-- Defaults. Everything here is editable from /admin later. Bank details are NOT public; shown only at checkout via server.
insert into public.site_settings (key, value, is_public) values
 ('company',  '{"name":"YungAdz Agency","owner":"Honour Chichebem Oparaoha","email":"oprahhonourbui@gmail.com","phone":"07041988231","logo_url":null,"favicon_url":null}', true),
 ('hero',     '{"headline":"Your files. Your privacy. Your control.","description":"Encrypt any file in your browser before it goes anywhere. We never see your file or your password.","primary_cta":"Encrypt a file","secondary_cta":"Decrypt a file"}', true),
 ('pricing',  '{"currency":"NGN","symbol":"₦","lifetime_price":999,"features":["Unlimited encryption","Larger file size limits","Secure encrypted cloud storage","Secure file-sharing links","Batch encryption","Longer file retention","Custom password options","Premium file management","All current premium features"]}', true),
 ('limits',   '{"free_per_day":1,"reset_timezone":"Africa/Lagos","free_max_mb":100,"premium_max_mb":2048}', true),
 ('storage',  '{"per_user_gb":5,"default_retention_days":90,"max_retention_days":365}', true),
 ('navigation','{"header":[{"label":"Encrypt","href":"/encrypt"},{"label":"Decrypt","href":"/decrypt"},{"label":"Pricing","href":"/pricing"},{"label":"FAQ","href":"/faq"}],"footer":[{"label":"About","href":"/about"},{"label":"Contact","href":"/contact"},{"label":"Privacy","href":"/privacy"},{"label":"Terms","href":"/terms"}],"footer_text":"© YungAdz Agency"}', true),
 ('announcement','{"enabled":false,"text":"","tone":"info"}', true),
 ('payment_account','{"account_name":"Honour Chichebem Oparaoha","account_number":"7041988231","bank":"Moniepoint MFB","instructions":"Transfer the exact amount, then submit your reference below. Premium unlocks after we verify the payment."}', false),
 ('notifications','{"email_enabled":false,"provider":null}', false)
on conflict (key) do nothing;

insert into public.site_content (slug, title, body_md) values
 ('about','About','YungAdz Agency builds simple, privacy-first tools.'),
 ('terms','Terms of Service','Edit this page from the admin dashboard.'),
 ('privacy','Privacy Policy','Edit this page from the admin dashboard.'),
 ('faq','FAQ','[]')
on conflict (slug) do nothing;

insert into public.theme_settings (mode, config) values
 ('published', '{"radius":14,"font":"inter","light":{"bg":"#fafaf9","surface":"#ffffff","text":"#1c1917","muted":"#78716c","border":"#e7e5e4","primary":"#1c1917","accent":"#0d9488"},"dark":{"bg":"#0c0a09","surface":"#171412","text":"#fafaf9","muted":"#a8a29e","border":"#292524","primary":"#fafaf9","accent":"#2dd4bf"}}'),
 ('draft',     '{"radius":14,"font":"inter","light":{"bg":"#fafaf9","surface":"#ffffff","text":"#1c1917","muted":"#78716c","border":"#e7e5e4","primary":"#1c1917","accent":"#0d9488"},"dark":{"bg":"#0c0a09","surface":"#171412","text":"#fafaf9","muted":"#a8a29e","border":"#292524","primary":"#fafaf9","accent":"#2dd4bf"}}')
on conflict (mode) do nothing;
