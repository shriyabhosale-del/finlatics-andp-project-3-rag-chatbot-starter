const { chunkText, sanitizeText } = require('../lib/chunker');

test('removes NUL bytes and control characters unsafe for PostgreSQL',()=>{const clean=sanitizeText('Hello\u0000 world\u0001');expect(clean).toBe('Hello world');expect(clean).not.toMatch(/\u0000|[\u0001-\u0008]/);});
test('creates token-bounded chunks',()=>{const text=Array.from({length:900},(_,i)=>`word${i}`).join(' ');const chunks=chunkText(text,100,10);expect(chunks.length).toBeGreaterThan(5);expect(chunks.every((c)=>typeof c.text==='string')).toBe(true);expect(chunks[0].pageNumber).toBe(1);});
test('returns no chunks for empty input',()=>expect(chunkText('   ')).toEqual([]));
