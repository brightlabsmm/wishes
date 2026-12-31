import {sqliteTable,integer,text,index} from 'drizzle-orm/sqlite-core';
export const lights=sqliteTable('lights',{id:text('id').primaryKey(),at:integer('at').notNull(),color:integer('color').notNull(),wish:text('wish'),hidden:integer('hidden').default(0).notNull()},t=>[index('time_idx').on(t.at)]);
