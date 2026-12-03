import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
export function database({kdfMigration=false,passkeyMigration=true,assistedMigration=false}={}){
  const sql=new DatabaseSync(':memory:');
  for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&(kdfMigration||!x.startsWith('0009'))&&(passkeyMigration||!/^001[012]/.test(x))&&(assistedMigration||!x.startsWith('0012'))).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
  const prepare=text=>{
    const make=args=>({text,args,async first(){return sql.prepare(text).get(...args)||null;},async all(){return {results:sql.prepare(text).all(...args)};},async run(){const result=sql.prepare(text).run(...args);return {meta:{changes:result.changes}};}});
    return {...make([]),bind:(...args)=>make(args)};
  };
  return {prepare,sql,async batch(statements){sql.exec('BEGIN');try{const results=[];for(const s of statements){const result=sql.prepare(s.text).run(...s.args);results.push({meta:{changes:result.changes}});}sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}};
}
