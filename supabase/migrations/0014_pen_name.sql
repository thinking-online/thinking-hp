-- ペンネーム（ランキングなど、ほかの生徒に見える所で使う名前）。既存生は前に集めたものを入れる
alter table students add column pen_name text check (pen_name is null or char_length(pen_name) between 1 and 20);
