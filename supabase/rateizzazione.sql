-- Eseguire una sola volta nel SQL Editor di Supabase: serve al tasto "Pagato" della Rateizzazione.
alter table public.dashboard_settings
  add column if not exists rateizzazione_pagato_mese text;
