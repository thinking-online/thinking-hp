-- シンクの使い方（ask / chat / verify など）。どこにお金がかかっているかを見るため
alter table ai_calls add column if not exists task text;
