-- Approximate city centres, used for the buyer's "within X km" distance filter (city-level accuracy).
CREATE TABLE IF NOT EXISTS city_coords (
  name_key TEXT PRIMARY KEY,         -- lower-case city name, e.g. 'brampton'
  name     TEXT NOT NULL,            -- display name, e.g. 'Brampton'
  province TEXT NOT NULL DEFAULT '',
  lat      DOUBLE PRECISION NOT NULL,
  lng      DOUBLE PRECISION NOT NULL
);

INSERT INTO city_coords (name_key, name, province, lat, lng) VALUES
 ('toronto','Toronto','ON',43.6532,-79.3832), ('scarborough','Scarborough','ON',43.7731,-79.2578),
 ('north york','North York','ON',43.7615,-79.4111), ('etobicoke','Etobicoke','ON',43.6205,-79.5132),
 ('mississauga','Mississauga','ON',43.5890,-79.6441), ('brampton','Brampton','ON',43.7315,-79.7624),
 ('markham','Markham','ON',43.8561,-79.3370), ('vaughan','Vaughan','ON',43.8361,-79.4983),
 ('richmond hill','Richmond Hill','ON',43.8828,-79.4403), ('oakville','Oakville','ON',43.4675,-79.6877),
 ('burlington','Burlington','ON',43.3255,-79.7990), ('milton','Milton','ON',43.5183,-79.8774),
 ('pickering','Pickering','ON',43.8384,-79.0868), ('ajax','Ajax','ON',43.8509,-79.0204),
 ('whitby','Whitby','ON',43.8975,-78.9429), ('oshawa','Oshawa','ON',43.8971,-78.8658),
 ('newmarket','Newmarket','ON',44.0592,-79.4613), ('aurora','Aurora','ON',44.0065,-79.4504),
 ('caledon','Caledon','ON',43.8668,-79.8597), ('halton hills','Halton Hills','ON',43.6293,-79.9496),
 ('georgetown','Georgetown','ON',43.6500,-79.9170), ('thornhill','Thornhill','ON',43.8160,-79.4240),
 ('woodbridge','Woodbridge','ON',43.7760,-79.5970), ('maple','Maple','ON',43.8500,-79.5110),
 ('concord','Concord','ON',43.8000,-79.4900), ('unionville','Unionville','ON',43.8650,-79.3120),
 ('port credit','Port Credit','ON',43.5540,-79.5860), ('streetsville','Streetsville','ON',43.5810,-79.7100),
 ('bolton','Bolton','ON',43.8750,-79.7300), ('bramalea','Bramalea','ON',43.7160,-79.7250),
 ('stouffville','Stouffville','ON',43.9710,-79.2450), ('brooklin','Brooklin','ON',43.9610,-78.9550),
 ('hamilton','Hamilton','ON',43.2557,-79.8711), ('kitchener-waterloo','Kitchener-Waterloo','ON',43.4516,-80.4925),
 ('kitchener','Kitchener','ON',43.4516,-80.4925), ('waterloo','Waterloo','ON',43.4643,-80.5204),
 ('cambridge','Cambridge','ON',43.3616,-80.3144), ('guelph','Guelph','ON',43.5448,-80.2482),
 ('london','London','ON',42.9849,-81.2453), ('st. catharines','St. Catharines','ON',43.1594,-79.2469),
 ('niagara falls','Niagara Falls','ON',43.0896,-79.0849), ('barrie','Barrie','ON',44.3894,-79.6903),
 ('peterborough','Peterborough','ON',44.3091,-78.3197), ('kingston','Kingston','ON',44.2312,-76.4860),
 ('windsor','Windsor','ON',42.3149,-83.0364), ('ottawa','Ottawa','ON',45.4215,-75.6972),
 ('montréal','Montréal','QC',45.5019,-73.5674), ('montreal','Montreal','QC',45.5019,-73.5674),
 ('québec city','Québec City','QC',46.8139,-71.2080), ('quebec city','Quebec City','QC',46.8139,-71.2080),
 ('vancouver','Vancouver','BC',49.2827,-123.1207), ('surrey','Surrey','BC',49.1913,-122.8490),
 ('victoria','Victoria','BC',48.4284,-123.3656), ('calgary','Calgary','AB',51.0447,-114.0719),
 ('edmonton','Edmonton','AB',53.5461,-113.4938), ('winnipeg','Winnipeg','MB',49.8951,-97.1384),
 ('saskatoon','Saskatoon','SK',52.1332,-106.6700), ('regina','Regina','SK',50.4452,-104.6189),
 ('halifax','Halifax','NS',44.6488,-63.5752), ('st. john''s','St. John''s','NL',47.5615,-52.7126),
 ('fredericton','Fredericton','NB',45.9636,-66.6431), ('charlottetown','Charlottetown','PE',46.2382,-63.1311),
 ('whitehorse','Whitehorse','YT',60.7212,-135.0568)
ON CONFLICT (name_key) DO NOTHING;
