-- Club colours no longer have to reuse the status colours (warning and danger mean "problem" everywhere else in the
-- app). Four neutral hues are added; existing clubs keep the colour they have.
alter table core.clubs drop constraint clubs_color_check;
alter table core.clubs add constraint clubs_color_check
  check (color in ('brand', 'info', 'warning', 'danger', 'teal', 'indigo', 'pink', 'slate'));
