const { buildCitations } = require('../lib/citations');

test('deduplicates document and page citations',()=>{const result=buildCitations([{document_id:'a',document_name:'A.pdf',page_number:4,similarity:.8},{document_id:'a',document_name:'A.pdf',page_number:4,similarity:.7},{document_id:'b',document_name:'B.pdf',page_number:2,similarity:.6}]);expect(result.sources).toHaveLength(2);expect(result.sources[0]).toMatchObject({id:'1',documentName:'A.pdf',page:4});expect(result.sources[1].documentName).toBe('B.pdf');});
