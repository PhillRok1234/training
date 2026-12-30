-- Freigaben für Magnesium und Vitamin D. Nach 003 einspielen, vor der neuen App.
alter table settings
  add column magnesium_ok boolean not null default false,
  add column vitamin_d_ok boolean not null default false;
