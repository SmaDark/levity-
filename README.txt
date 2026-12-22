LEVITY website v3 — Supabase connected

Files:
- index.html, flowers.html, jewelry.html, about.html, contacts.html
- admin.html — admin panel
- admin.js, admin.css — admin interface
- config.js — Supabase Project URL and Publishable key
- script.js, styles.css

Deployment:
1. Upload all files from this archive to the ROOT of the GitHub Pages repository (replace the old files).
2. Wait for GitHub Pages to publish.
3. Open https://smadark.github.io/levity-/admin.html to sign in.
4. Sign in with the email/password created in Supabase Authentication → Users.
5. Add a product, select Flowers or Jewelry, select a category, add images and save.
6. Published products appear on the corresponding public catalog page.

Security:
- config.js contains only the Supabase Project URL and browser-safe Publishable key.
- NEVER put a Supabase Secret key or service_role key in website files.
- Admin permissions are enforced by Supabase RLS policies and the configured administrator UID.
- The storage bucket must remain Public for public image URLs to work. A broad SELECT policy on storage.objects is not needed for public buckets; the public bucket serves objects by URL without allowing clients to list all objects.

Important:
- The admin panel is a client-side interface; actual authorization is enforced by Supabase.
- The order request form and editable site-wide content settings are not included yet.
- Existing product photo objects are stored in the levity-products bucket. Do not delete the bucket.


Версия 5: исправлена загрузка страницы изделия. Страница товара запрашивает запись напрямую из products и не зависит от вложенной связи categories.
