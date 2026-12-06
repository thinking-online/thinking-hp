-- シンク（AI）をどの鍵で動かしたか：own = 塾の Claude API の鍵（塾の残高）／ gateway = Netlify が用意する鍵
alter table ai_calls add column route text;
