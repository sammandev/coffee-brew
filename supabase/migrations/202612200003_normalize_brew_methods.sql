-- Recipes saved before the method picker stored either a label ("Pour Over") or a slug ("pour_over").
-- Rewrite the slugs to the labels the picker stores. Methods that are not on the list are left as typed.
alter table public.brews disable trigger trg_brews_updated_at;

update public.brews
set brew_method = case lower(regexp_replace(brew_method, '[\s_\-\u2010-\u2015]+', '', 'g'))
	when 'pourover' then 'Pour Over'
	when 'v60' then 'V60'
	when 'chemex' then 'Chemex'
	when 'kalitawave' then 'Kalita Wave'
	when 'aeropress' then 'AeroPress'
	when 'frenchpress' then 'French Press'
	when 'cleverdripper' then 'Clever Dripper'
	when 'siphon' then 'Siphon'
	when 'espresso' then 'Espresso'
	when 'mokapot' then 'Moka Pot'
	when 'coldbrew' then 'Cold Brew'
	else brew_method
end
where lower(regexp_replace(brew_method, '[\s_\-\u2010-\u2015]+', '', 'g')) in (
	'pourover', 'v60', 'chemex', 'kalitawave', 'aeropress', 'frenchpress', 'cleverdripper', 'siphon', 'espresso', 'mokapot', 'coldbrew'
);

alter table public.brews enable trigger trg_brews_updated_at;
