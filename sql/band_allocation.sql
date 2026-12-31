-- Made by Farbod Yekta.
-- RF Spectrum & Antenna Propagation Workbench - radio band allocation schema.
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS bands (
  id INTEGER PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES services(id),
  band TEXT NOT NULL,
  low_mhz REAL NOT NULL,
  high_mhz REAL NOT NULL,
  region TEXT NOT NULL
);

INSERT OR IGNORE INTO services (id, name) VALUES (1, 'Amateur'), (2, 'Broadcast'), (3, 'ISM'), (4, 'Mobile'), (5, 'Public Safety'), (6, 'Satellite');

INSERT OR IGNORE INTO bands (id, service_id, band, low_mhz, high_mhz, region) VALUES
  (1, 1, '160 m', 1.8, 2.0, 'ITU R1/R2/R3'),
  (2, 1, '80 m', 3.5, 4.0, 'ITU R2'),
  (3, 1, '40 m', 7.0, 7.3, 'ITU R2'),
  (4, 1, '20 m', 14.0, 14.35, 'Worldwide'),
  (5, 1, '2 m', 144, 148, 'ITU R2'),
  (6, 1, '70 cm', 420, 450, 'ITU R2'),
  (7, 2, 'AM MW', 0.535, 1.705, 'Worldwide'),
  (8, 2, 'FM', 88, 108, 'Worldwide'),
  (9, 2, 'UHF TV', 470, 608, 'US'),
  (10, 3, '915 MHz', 902, 928, 'ITU R2'),
  (11, 3, '2.4 GHz', 2400, 2483.5, 'Worldwide'),
  (12, 3, '5.8 GHz', 5725, 5875, 'Worldwide'),
  (13, 4, 'LTE B5 / 850', 824, 894, 'US'),
  (14, 4, 'PCS 1900', 1850, 1990, 'US'),
  (15, 4, 'AWS', 1710, 2155, 'US'),
  (16, 4, 'C-band 5G', 3700, 3980, 'US'),
  (17, 5, 'VHF', 150, 174, 'US'),
  (18, 5, 'UHF', 450, 470, 'US'),
  (19, 5, '700 MHz', 758, 775, 'US'),
  (20, 5, '800 MHz', 851, 869, 'US'),
  (21, 6, 'GPS L1', 1575.42, 1575.42, 'Worldwide'),
  (22, 6, 'Ku downlink', 10700, 12750, 'Worldwide');

-- SELECT s.name, b.band, b.low_mhz, b.high_mhz, b.region FROM bands b JOIN services s ON s.id = b.service_id ORDER BY s.name, b.low_mhz;
