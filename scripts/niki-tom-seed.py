#!/usr/bin/env python3
"""
Generates supabase/seed/niki-tom.sql: the test page for Niki & Tom, our first real couple.
A destination wedding weekend in Bogotá, Colombia, April 1–4, 2027 (slug "niki-tom").

    python3 scripts/niki-tom-seed.py        # writes the SQL
    # then run supabase/seed/niki-tom.sql in the Supabase SQL editor (re-runnable)

The SQL deletes and recreates the "niki-tom" event, with a few test households whose
emails are @example.com (nothing can be delivered to them). Venues marked "to be
confirmed" are placeholders until the couple confirms them.
"""
import json
import uuid
from pathlib import Path

NS = uuid.UUID("0f6a3c51-6b7e-4f0e-9c1a-5d2b8e7a4c10")
uid = lambda *k: str(uuid.uuid5(NS, "/".join(map(str, k))))
token = lambda *k: uuid.uuid5(NS, "token/" + "/".join(map(str, k))).hex[:24]
q = lambda s: "null" if s is None else "'" + str(s).replace("'", "''") + "'"
arr = lambda xs: "array[" + ",".join(q(x) for x in xs) + "]::text[]" if xs else "'{}'::text[]"

SLUG = "niki-tom"
EV = uid("event")
TZ = "America/Bogota"
sql: list[str] = []
add = sql.append

add("begin;")
add(f"delete from campaigns where event_id in (select id from events where slug = '{SLUG}');")
add(f"delete from automations where event_id in (select id from events where slug = '{SLUG}');")
add(f"delete from events where slug = '{SLUG}';")
add(f"""insert into events (id, slug, type, title, hosts, event_date, timezone, locale, status, rsvp_deadline, limits, meal_options, final_count_due)
values ('{EV}', '{SLUG}', 'wedding', 'Niki & Tom''s Wedding', 'Niki & Tom', '2027-04-03', '{TZ}', 'en', 'active',
  '2027-02-01', '{{"max_guests": 250, "max_messages": 1500}}', array['Beef','Fish','Vegetarian'], '2027-03-01');""")

# ---------- The weekend (Bogotá is UTC-5 all year, no daylight saving) ----------
SESSIONS = [
    ("Welcome drinks", "2027-04-01 19:00", "Venue to be confirmed", "La Candelaria, Bogotá", "https://maps.google.com/?q=La+Candelaria+Bogota"),
    ("A day in Bogotá", "2027-04-02 10:00", "Monserrate & La Candelaria (optional)", "Meeting point: hotel lobby", "https://maps.google.com/?q=Cerro+de+Monserrate+Bogota"),
    ("Ceremony", "2027-04-03 16:00", "Hacienda to be confirmed", "Sabana de Bogotá", None),
    ("Reception", "2027-04-03 18:30", "Hacienda to be confirmed", "Sabana de Bogotá", None),
    ("Farewell brunch", "2027-04-04 11:00", "Venue to be confirmed", "Bogotá", None),
]
add("insert into event_sessions (id, event_id, name, starts_at, venue_name, address, map_url, sort) values\n" + ",\n".join(
    f"('{uid('s', i)}', '{EV}', {q(n)}, timestamp '{t}' at time zone '{TZ}', {q(v)}, {q(a)}, {q(m)}, {i})"
    for i, (n, t, v, a, m) in enumerate(SESSIONS)) + ";")

# ---------- Website: Midnight template, Emerald palette, gold seal ----------
sections = [
    {"id": "hero", "type": "hero", "title": "Niki & Tom", "subtitle": "Bogotá · Colombia · April 1–4, 2027", "imageUrl": ""},
    {"id": "countdown", "type": "countdown"},
    {"id": "welcome", "type": "text", "title": "Bienvenidos", "body":
        "We're getting married in Bogotá, and we can't imagine it without you.\n\n"
        "Join us for a long weekend high in the Andes: welcome drinks on Thursday, a day exploring the city on Friday, "
        "the wedding on Saturday and a slow farewell brunch on Sunday. Come for the wedding, stay for the arepas."},
    {"id": "schedule", "type": "schedule", "title": "The weekend"},
    {"id": "travel", "type": "text", "title": "Getting here", "body":
        "Fly into El Dorado International Airport (BOG), with direct flights from Miami, New York, Madrid, Mexico City and more. "
        "It's about 30–45 minutes by taxi or Uber to the north of the city.\n\n"
        "Bogotá sits at 2,640 m (8,660 ft). Take it easy on the first day, drink plenty of water and go light on the aguardiente until the wedding.\n\n"
        "April is spring-like but rainy: days around 19°C (66°F), cool evenings around 9°C (48°F). Bring a warm layer and a small umbrella."},
    {"id": "stay", "type": "text", "title": "Where to stay", "body":
        "We're arranging a room block in the north of the city (Zona G / Chapinero), close to restaurants and the welcome drinks. "
        "Details and the booking link are coming soon. We'll also run shuttles to and from the wedding on Saturday."},
    {"id": "dress", "type": "text", "title": "What to wear", "body":
        "Welcome drinks: smart casual.\nWedding: black tie optional. Emerald and gold are very welcome.\n"
        "Evenings get chilly in the Sabana, so bring a wrap or a jacket."},
    {"id": "gifts", "type": "gifts", "title": "Gifts", "text":
        "Travelling to Colombia is the best gift we could ask for. If you'd still like to give something, a honeymoon fund is on its way.", "links": []},
    {"id": "rsvp", "type": "rsvp", "title": "RSVP", "text": "Please reply by February 1, 2027, so we can plan the weekend (and the shuttles) around you."},
    {"id": "faq", "type": "faq", "title": "Good to know", "items": [
        {"q": "Do I need a visa?", "a": "Travellers from the US, Canada, the UK and the EU don't need a visa for short stays. Check the requirements for your passport, and fill in the free Check-MIG form online before you fly."},
        {"q": "What currency do they use?", "a": "Colombian pesos (COP). Cards are accepted almost everywhere in the city; carry a little cash for taxis, tips and markets."},
        {"q": "How do I get around?", "a": "Uber and DiDi work well. On the wedding day we'll have shuttles from the hotel to the hacienda and back."},
        {"q": "Is it safe?", "a": "The north of Bogotá, where we'll be, is lively and easy to enjoy. Use the usual big-city common sense: ride apps instead of street taxis at night, and keep your phone out of sight."},
        {"q": "Do people speak English?", "a": "Many people in hotels and restaurants do, but a few words of Spanish go a long way: gracias, por favor, ¡salud!"},
        {"q": "Can I bring a plus-one?", "a": "Your invitation shows everyone we've reserved a seat for. If it includes a guest, you can add their name when you RSVP."},
    ]},
]
style = {
    "palette": {"bg": "#08201a", "fg": "#ece5d0", "accent": "#cfae66", "muted": "#0d2b23"},
    "headingFont": "Cinzel", "bodyFont": "Montserrat", "overlay": 55,
    "logoUrl": "/clients/niki-tom/seal.png",
}
add(f"insert into event_sites (event_id, theme_id, sections, published, style) values ('{EV}', 'midnight', {q(json.dumps(sections, ensure_ascii=False))}::jsonb, true, {q(json.dumps(style))}::jsonb);")
add(f"insert into venue_layouts (event_id, name) values ('{EV}', 'Hacienda');")

# ---------- RSVP questions ----------
add(f"""insert into rsvp_questions (id, event_id, label, kind, options, per_guest, sort) values
('{uid('q', 1)}', '{EV}', 'When do you arrive in Bogotá?', 'select', array['Before March 31','March 31','April 1','April 2','April 3'], false, 0),
('{uid('q', 2)}', '{EV}', 'Would you like a room in our hotel block?', 'select', array['Yes, please','No, we have a place'], false, 1),
('{uid('q', 3)}', '{EV}', 'Will you take the wedding shuttle?', 'select', array['Yes','No'], false, 2),
('{uid('q', 4)}', '{EV}', 'One song that gets you dancing', 'text', '{{}}', false, 3);""")

# ---------- Test households (example.com: nothing is ever delivered) ----------
HOUSEHOLDS = [
    ("Niki & Tom", "Both", [("Niki", None), ("Tom", None)], 0),
    ("The Rivera family (test)", "Niki", [("Laura", "Rivera"), ("Andrés", "Rivera"), ("Sofía", "Rivera")], 0),
    ("Sam Taylor (test)", "Tom", [("Sam", "Taylor")], 1),
    ("Emma & Jack Wilson (test)", "Tom", [("Emma", "Wilson"), ("Jack", "Wilson")], 0),
]
hh_rows, g_rows = [], []
for i, (name, side, members, plus) in enumerate(HOUSEHOLDS):
    hid = uid("hh", i)
    hh_rows.append(f"('{hid}', '{EV}', {q(name)}, '{token('hh', i)}', {q(side)}, array['Test']::text[], {plus})")
    for j, (first, last) in enumerate(members):
        email = f"{first.lower().replace('í', 'i').replace('é', 'e')}{'.' + last.lower() if last else ''}+{SLUG}@example.com"
        child = name.startswith("The Rivera") and j == 2
        g_rows.append(f"('{uid('g', i, j)}', '{EV}', '{hid}', {q(first)}, {q(last)}, {q(None if child else email)}, {str(child).lower()})")
add("insert into households (id, event_id, name, token, side, tags, max_plus_ones) values\n" + ",\n".join(hh_rows) + ";")
add("insert into guests (id, event_id, household_id, first_name, last_name, email, is_child) values\n" + ",\n".join(g_rows) + ";")

# ---------- Invitations ----------
INVITE = ("Dear {{first_name}},\n\n"
          "We're getting married in Bogotá, Colombia, and we would love for you to be there.\n\n"
          "Join us for a long weekend, April 1–4, 2027: welcome drinks on Thursday, a day in the city on Friday, "
          "the wedding on Saturday and a farewell brunch on Sunday.\n\n"
          "Travel tips, hotels and the full schedule are on our page, together with your personal RSVP.\n\n"
          "With love,\nNiki & Tom")
SAVE = ("Dear {{first_name}},\n\n"
        "Save the date: we're getting married in Bogotá, Colombia, on April 3, 2027, with a weekend of celebrations from April 1 to 4.\n\n"
        "A formal invitation will follow. In the meantime, everything we know so far is on our page.\n\n"
        "Niki & Tom")
REMIND = ("Hi {{first_name}},\n\n"
          "We're finalising hotels and shuttles for Bogotá and haven't heard from you yet. "
          "Could you let us know by February 1 if you can make it?\n\nNiki & Tom")
WA = "Hi {{first_name}}, you're invited to {{event_title}} on {{event_date}}. RSVP here: {{rsvp_link}}"
add(f"""insert into message_templates (event_id, channel, name, subject, body, wa_template_name, wa_language) values
('{EV}', 'email', 'Save the date', 'Save the date · Niki & Tom · Bogotá 2027', {q(SAVE)}, null, null),
('{EV}', 'email', 'Invitation', 'You''re invited · Niki & Tom · Bogotá, April 1–4, 2027', {q(INVITE)}, null, null),
('{EV}', 'email', 'RSVP reminder', 'Bogotá is calling · please RSVP by February 1', {q(REMIND)}, null, null),
('{EV}', 'whatsapp', 'WhatsApp invitation', null, {q(WA)}, 'event_invitation', 'en_US');""")

add("commit;")
out = Path(__file__).resolve().parents[1] / "supabase" / "seed" / "niki-tom.sql"
out.write_text("-- Generated by scripts/niki-tom-seed.py. Re-runnable: replaces the 'niki-tom' event.\n" + "\n".join(sql) + "\n")
print("wrote", out)
for i, (name, *_rest) in enumerate(HOUSEHOLDS):
    print(f"  {name}: /{SLUG}?i={token('hh', i)}")
