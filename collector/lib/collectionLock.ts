import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// An independent SQLite transaction provides an OS-released workspace lock.
// Crashes cannot leave stale PID files. The event DB is not locked here.
export function withCollectionLock<T>(fn:()=>T):T {
  const dir=path.resolve('.tokens-cache');
  mkdirSync(dir,{recursive:true,mode:0o700});
  const db=new DatabaseSync(path.join(dir,'collection-lock.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout=0;');
    try{db.exec('BEGIN IMMEDIATE');}catch{throw new Error('Another Ledger measurement is running. Try again after it finishes.');}
    try{return fn();}finally{db.exec('ROLLBACK');}
  }finally{db.close();}
}
export async function withCollectionLockAsync<T>(fn:()=>Promise<T>):Promise<T> {
  const dir=path.resolve('.tokens-cache');
  mkdirSync(dir,{recursive:true,mode:0o700});
  const db=new DatabaseSync(path.join(dir,'collection-lock.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout=0;');
    try{db.exec('BEGIN IMMEDIATE');}catch{throw new Error('Another Ledger measurement is running. Try again after it finishes.');}
    try{return await fn();}finally{db.exec('ROLLBACK');}
  }finally{db.close();}
}
