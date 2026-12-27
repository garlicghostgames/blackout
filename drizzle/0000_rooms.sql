CREATE TABLE rooms (code TEXT PRIMARY KEY, host TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL, state TEXT NOT NULL DEFAULT '{}', public INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL DEFAULT 'Blackout room');
--> statement-breakpoint
CREATE TABLE members (room TEXT NOT NULL, id TEXT NOT NULL, token TEXT NOT NULL, name TEXT NOT NULL, seen INTEGER NOT NULL, input TEXT NOT NULL DEFAULT '{}', offer TEXT NOT NULL DEFAULT '', answer TEXT NOT NULL DEFAULT '', PRIMARY KEY(room,id));
--> statement-breakpoint
CREATE INDEX members_room_seen ON members(room,seen);
