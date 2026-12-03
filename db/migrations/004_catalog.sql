CREATE TABLE product_categories(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL UNIQUE,active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)));
ALTER TABLE products ADD COLUMN category_id TEXT REFERENCES product_categories(id);
ALTER TABLE products ADD COLUMN short_description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(images_json));
ALTER TABLE products ADD COLUMN created_at INTEGER;
ALTER TABLE products ADD COLUMN updated_at INTEGER;
ALTER TABLE products ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN search_title TEXT NOT NULL DEFAULT '';
CREATE TABLE product_favorites(user_id TEXT NOT NULL REFERENCES users(id),product_id TEXT NOT NULL REFERENCES products(id),PRIMARY KEY(user_id,product_id));
