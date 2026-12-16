-- 2026-12-16: Culture & Entertainment is folded into Music. Its sources move to Music but are switched off (they are mostly
-- film/TV and would crowd out music news); the owner can re-enable any of them. Their cached stories are dropped.
delete from articles where category_slug = 'culture';
update sources set category_slug = 'music', enabled = false where category_slug = 'culture';
delete from categories where slug = 'culture';
update user_preferences set category_interest = category_interest - 'culture', category_cooldowns = category_cooldowns - 'culture';
