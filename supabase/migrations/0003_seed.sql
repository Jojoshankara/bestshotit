-- BestShotIt — seed content
-- Run after 0002_rls.sql. Safe to re-run: existing rows are left untouched.

insert into public.site_settings (id) values (true) on conflict (id) do nothing;
insert into public.hero_settings (id) values (true) on conflict (id) do nothing;

update public.site_settings
set social_links = '[
  {"label":"Instagram","href":"https://instagram.com/"},
  {"label":"Email","href":"mailto:hello@bestshotit.example"}
]'::jsonb,
    contact_email = coalesce(contact_email, 'hello@bestshotit.example'),
    seo_description = 'BestShotIt — photography and creative direction. Selected work.'
where id = true and social_links = '[]'::jsonb;

-- ---------------------------------------------------------------------------
-- pages
-- ---------------------------------------------------------------------------

insert into public.pages (slug, title, seo_title, seo_description) values
  ('home',    'Home',    'BestShotIt',           'Photography and creative direction.'),
  ('about',   'About',   'About — BestShotIt',   'About BestShotIt.'),
  ('contact', 'Contact', 'Contact — BestShotIt', 'Get in touch with BestShotIt.')
on conflict (slug) do nothing;

-- home sections
insert into public.page_sections (page_id, section_type, sort_order, content)
select p.id, s.section_type, s.sort_order, s.content
from public.pages p
cross join (values
  ('intro', 0, '{
     "eyebrow": "BestShotIt",
     "heading": "Photography and creative direction for people who care how it looks.",
     "body": "A small studio practice built around light, patience and restraint. Available for commissions, editorial and brand work."
   }'::jsonb),
  ('selected_work', 1, '{
     "heading": "Selected Work",
     "link_label": "View all projects",
     "limit": 4
   }'::jsonb),
  ('about_preview', 2, '{
     "heading": "Approach",
     "body": "Every commission starts with a conversation and ends with a considered edit. No filler frames, no rushed selects — a tight set of images that hold up in print and on screen.",
     "link_label": "More about the studio"
   }'::jsonb),
  ('services', 3, '{
     "heading": "Disciplines",
     "items": [
       {"title": "Editorial", "body": "Features, portraits and reportage for print and digital publications."},
       {"title": "Brand", "body": "Campaign and catalogue imagery, art direction and on-set supervision."},
       {"title": "Archive", "body": "Cataloguing, retouching and print preparation for existing bodies of work."}
     ]
   }'::jsonb),
  ('contact_cta', 4, '{
     "heading": "Let''s work",
     "body": "Currently taking commissions. Tell me about the project and the timeline.",
     "link_label": "Start a conversation"
   }'::jsonb)
) as s(section_type, sort_order, content)
where p.slug = 'home'
  and not exists (select 1 from public.page_sections ps where ps.page_id = p.id);

-- about sections
insert into public.page_sections (page_id, section_type, sort_order, content)
select p.id, s.section_type, s.sort_order, s.content
from public.pages p
cross join (values
  ('about_body', 0, '{
     "heading": "About",
     "body": "BestShotIt is a photography and creative direction studio. The work runs from quiet editorial portraiture to long-form documentary series, and the process stays the same throughout: research, a small kit, and enough time on location to let something honest happen.\n\nThe studio works with publications, brands and private commissions, and handles everything from the first treatment through to the final print file."
   }'::jsonb),
  ('services', 1, '{
     "heading": "Disciplines",
     "items": [
       {"title": "Editorial", "body": "Features, portraits and reportage."},
       {"title": "Brand", "body": "Campaign imagery and art direction."},
       {"title": "Archive", "body": "Cataloguing, retouching and print preparation."}
     ]
   }'::jsonb)
) as s(section_type, sort_order, content)
where p.slug = 'about'
  and not exists (select 1 from public.page_sections ps where ps.page_id = p.id);

-- contact sections
insert into public.page_sections (page_id, section_type, sort_order, content)
select p.id, s.section_type, s.sort_order, s.content
from public.pages p
cross join (values
  ('contact_body', 0, '{
     "heading": "Contact",
     "body": "For commissions, prints and general enquiries. I read everything and reply to most things within a couple of days."
   }'::jsonb)
) as s(section_type, sort_order, content)
where p.slug = 'contact'
  and not exists (select 1 from public.page_sections ps where ps.page_id = p.id);

-- ---------------------------------------------------------------------------
-- placeholder projects
--
-- Category is deliberately "Sample" so the seed is obvious in the UI. Replace
-- or delete these from /admin/projects once real work is uploaded.
-- ---------------------------------------------------------------------------

insert into public.projects
  (slug, title, short_description, description, category, client, project_year,
   location, credits, status, is_featured, featured_order, sort_order)
values
  ('northern-light', 'Northern Light',
   'Placeholder project — replace from the admin.',
   'A short winter series shot over four mornings. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2025, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 0, 0),
  ('salt-and-paper', 'Salt & Paper',
   'Placeholder project — replace from the admin.',
   'A still-life study in three sittings. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2025, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 1, 1),
  ('the-quiet-hours', 'The Quiet Hours',
   'Placeholder project — replace from the admin.',
   'Portraits made between shifts. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2024, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 2, 2),
  ('low-tide', 'Low Tide',
   'Placeholder project — replace from the admin.',
   'Coastline, repeated. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2024, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 3, 3),
  ('field-notes', 'Field Notes',
   'Placeholder project — replace from the admin.',
   'An ongoing archive. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2024, 'Placeholder', 'Photography — BestShotIt',
   'published', false, 0, 4),
  ('after-hours', 'After Hours',
   'Placeholder project — replace from the admin.',
   'Night work. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2023, 'Placeholder', 'Photography — BestShotIt',
   'published', false, 0, 5)
on conflict (slug) do nothing;
