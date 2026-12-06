import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function HomePage() {
  const [conversations,setConversations]=useState([]);
  const [conversationId,setConversationId]=useState(null);
  const [messages,setMessages]=useState([]);
  const [documents,setDocuments]=useState([]);
  const [selected,setSelected]=useState([]);
  const [question,setQuestion]=useState('');
  const [loading,setLoading]=useState(false);
  const [uploadOpen,setUploadOpen]=useState(false);
  const [textName,setTextName]=useState('Pasted text');
  const [pastedText,setPastedText]=useState('');
  const [error,setError]=useState('');
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [pendingFiles,setPendingFiles]=useState([]);
  const [uploading,setUploading]=useState(false);
  const [uploadStatus,setUploadStatus]=useState('');
  const [pageLoading,setPageLoading]=useState(true);
  const fileRef=useRef();
  const bottomRef=useRef();

  async function api(path,options={}) { const r=await fetch(path,options); if(r.status===401){window.location.href='/login';throw new Error('Authentication required');} return r; }
  async function loadAll(showOverlay=false) {
    if (showOverlay) setPageLoading(true);
    try {
      const [c,d]=await Promise.all([api('/api/conversations'),api('/api/documents')]);
      const [conversationData,documentData]=await Promise.all([c.json(),d.json()]);
      setConversations(conversationData.data||[]);
      setDocuments(documentData.data||[]);
    } finally {
      if (showOverlay) {
        await new Promise((resolve)=>setTimeout(resolve,450));
        setPageLoading(false);
      }
    }
  }

  async function refreshWithPageLoader() {
    setPageLoading(true);
    try {
      await loadAll(false);
      await new Promise((resolve)=>setTimeout(resolve,450));
    } catch (e) {
      setError(e.message);
    } finally {
      setPageLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    loadAll(true).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function openConversation(id) {
    setConversationId(id); setSidebarOpen(false);
    const r=await api(`/api/conversations?id=${encodeURIComponent(id)}`); const j=await r.json();
    if(j.ok) setMessages(j.data.messages.map((m)=>({...m,sources:[]}))); else setError(j.error.message);
  }
  async function newConversation(){
    const r=await api('/api/conversations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'New conversation'})});
    const j=await r.json(); if(j.ok){setConversationId(j.data.id);setMessages([]);loadAll();}
  }
  async function renameConversation(id) { const title=window.prompt('Conversation title'); if(!title)return; await api(`/api/conversations?id=${encodeURIComponent(id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({title})}); loadAll(); }
  async function deleteConversation(id) { if(!window.confirm('Delete this conversation?'))return; await api(`/api/conversations?id=${encodeURIComponent(id)}`,{method:'DELETE'}); if(conversationId===id){setConversationId(null);setMessages([]);} loadAll(); }

  async function uploadFiles(files) {
    const selectedFiles = Array.from(files || []);
    if (!selectedFiles.length) return;

    setError('');
    setUploading(true);
    setUploadStatus(`Extracting and chunking ${selectedFiles.length} PDF${selectedFiles.length === 1 ? '' : 's'}…`);

    try {
      const failures=[];
      let successCount=0;

      for (let index=0; index<selectedFiles.length; index+=1) {
        const file=selectedFiles[index];
        setUploadStatus(`Processing ${index+1} of ${selectedFiles.length}: ${file.name} — extracting, chunking, and indexing…`);

        const form=new FormData();
        form.append('files',file);
        const r=await api('/api/upload',{method:'POST',body:form});
        const j=await r.json();

        if(!j.ok) {
          failures.push({ name:file.name, error:j.error?.message || 'PDF upload failed' });
        } else {
          const failure=(j.data||[]).find((item)=>item.status==='failed');
          if(failure) failures.push(failure);
          else successCount+=1;
        }
      }

      if (failures.length) {
        setError(failures.map((item)=>`${item.name}: ${item.error}`).join('\n'));
        setUploadStatus(`Processed ${successCount} of ${selectedFiles.length} PDF${selectedFiles.length === 1 ? '' : 's'}`);
      } else {
        setUploadStatus(`Successfully processed ${successCount} PDF${successCount === 1 ? '' : 's'}`);
      }

      setPendingFiles([]);
      await refreshWithPageLoader();
    } catch (e) {
      setError(e.message);
      setUploadStatus('Upload could not be completed');
    } finally {
      setUploading(false);
    }
  }
  async function addText(){
    if(!pastedText.trim())return;
    setError('');
    setUploading(true);
    setUploadStatus('Chunking pasted text…');

    try {
      const r=await api('/api/text-document',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:textName,text:pastedText})});
      const j=await r.json();
      if(!j.ok) throw new Error(j.error?.message || 'Text upload failed');
      setPastedText('');
      setUploadStatus('Text source added successfully');
      await refreshWithPageLoader();
    } catch (e) {
      setError(e.message);
      setUploadStatus('Text upload could not be completed');
    } finally {
      setUploading(false);
    }
  }

  async function sendQuestion(text=question) {
    const value=text.trim(); if(!value||loading)return;
    setError(''); setLoading(true); setQuestion('');
    setMessages((current)=>[...current,{id:`user-${Date.now()}`,role:'user',content:value,sources:[]}]);
    const assistantIndex=messages.length+1;
    setMessages((current)=>[...current,{id:`assistant-${Date.now()}`,role:'assistant',content:'',sources:[],pending:true}]);
    let answer=''; let sourceData=[];
    try {
      const r=await api('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({conversationId: conversationId || undefined,question:value,documentIds:selected,mode:selected.length?'selected':'all'})});
      if(!r.ok){const j=await r.json();throw new Error(j.error?.message||'Chat request failed');}
      const reader=r.body.getReader(); const decoder=new TextDecoder(); let buffer='';
      while(true){
        const {done,value}=await reader.read(); if(done)break; buffer+=decoder.decode(value,{stream:true});
        const blocks=buffer.split('\n\n'); buffer=blocks.pop()||'';
        for(const block of blocks){
          const eventLine=block.split('\n').find((l)=>l.startsWith('event:'));
          const dataLine=block.split('\n').find((l)=>l.startsWith('data:'));
          if(!eventLine||!dataLine)continue;
          const event=eventLine.slice(6).trim(); const data=JSON.parse(dataLine.slice(5));
          if(event==='meta'&&!conversationId)setConversationId(data.conversationId);
          if(event==='sources')sourceData=data.sources;
          if(event==='token'){
            answer+=data.text; setLoading(false);
            setMessages((current)=>current.map((m,i)=>i===assistantIndex?{...m,content:answer,pending:true}:m));
          }
          if(event==='done'){
            setMessages((current)=>current.map((m,i)=>i===assistantIndex?{...m,pending:false,sources:sourceData}:m));
            await loadAll();
          }
          if(event==='error')throw new Error(data.message);
        }
      }
    }catch(e){setError(e.message);setLoading(false);setMessages((current)=>current.map((m,i)=>i===assistantIndex?{...m,pending:false,content:answer||'The response could not be completed.'}:m));}
  }

  async function copyAnswer(text){await navigator.clipboard.writeText(text)}

  async function openKnowledgePanel(){
    const willOpen=!uploadOpen;
    setUploadOpen(willOpen);
    if(willOpen) await refreshWithPageLoader();
  }

  return <main className="app-shell">
    {pageLoading&&<div className="page-loading-overlay" role="status" aria-live="polite" aria-label="Loading documents and conversations"><div className="page-loader"><span className="page-loader-ring"/><span className="page-loader-logo">A</span><span className="page-loader-text">Loading your workspace…</span></div></div>}
    <aside className={`sidebar ${sidebarOpen?'open':''}`}>
      <div className="brand"><span className="brand-mark">A</span>Document AI</div>
      <button className="new-chat" onClick={newConversation}>＋ New conversation</button>
      <div className="conversation-list">
        {conversations.map((c)=><div key={c.id} className={`conversation-item ${conversationId===c.id?'active':''}`}><button style={{border:0,background:'transparent',color:'inherit',textAlign:'left',flex:1}} onClick={()=>openConversation(c.id)}>{c.title}</button><div className="conversation-actions"><button onClick={()=>renameConversation(c.id)} title="Rename">✎</button><button onClick={()=>deleteConversation(c.id)} title="Delete">×</button></div></div>)}
      </div>
    </aside>
    <section className="workspace">
      <header className="topbar"><button className="icon-button" style={{display:'none'}} onClick={()=>setSidebarOpen(true)}>☰</button><h2>{conversationId?'Document chat':'New conversation'}</h2><div className="top-actions"><button className="ghost-button" onClick={openKnowledgePanel}>＋ Add knowledge</button><button className="ghost-button" onClick={()=>window.location.href='/documents'}>Documents</button></div></header>
      {uploadOpen&&<div className="upload-panel"><h3>Add knowledge</h3>
        <input ref={fileRef} type="file" accept="application/pdf" multiple disabled={uploading} onChange={(e)=>setPendingFiles(Array.from(e.target.files||[]))}/>
        {pendingFiles.length>0&&<div className="pending-files">{pendingFiles.map((file)=><div className="source-chip" key={`${file.name}-${file.size}`}>{file.name}<button aria-label={`Remove ${file.name}`} onClick={()=>setPendingFiles(pendingFiles.filter((item)=>item!==file))}>×</button></div>)}</div>}
        <button className="primary-button" style={{marginTop:'10px'}} disabled={uploading||pendingFiles.length===0} onClick={()=>uploadFiles(pendingFiles)}>Add PDF{pendingFiles.length>1?'s':''}</button>
        <p className="document-status">PDF files up to 20 MB</p>
        {uploading&&<div className="upload-progress" role="status"><span className="spinner"/><span>{uploadStatus}</span></div>}
        {!uploading&&uploadStatus&&<p className="document-status" role="status">{uploadStatus}</p>}
        <hr/><div className="text-row"><input value={textName} onChange={(e)=>setTextName(e.target.value)} placeholder="Source name"/><textarea value={pastedText} onChange={(e)=>setPastedText(e.target.value)} placeholder="Paste text here"/><button className="primary-button" disabled={uploading||!pastedText.trim()} onClick={addText}>{uploading?'Adding…':'Add text'}</button></div>
      </div>}
      <div className="chat-area">
        {messages.length===0&&<div style={{textAlign:'center',marginTop:'18%',color:'var(--muted)'}}><h2>Ask about your documents</h2><p>Upload PDFs or paste text, then choose knowledge sources.</p></div>}
        {messages.map((m,index)=><div key={m.id||index} className={`message-row ${m.role}`}><div className="message-bubble"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>{m.pending&&<div className="loading-dots"><i/><i/><i/></div>}{m.sources?.length>0&&<div className="source-list"><strong>Sources</strong><br/>{m.sources.map((s)=><button key={`${s.documentId}-${s.page}`} className="source-link" onClick={()=>window.open(`/documents?highlight=${encodeURIComponent(s.documentId)}&page=${s.page}`,'_blank')}>[{s.id}] {s.documentName}, Page {s.page}</button>)}</div>}{m.role==='assistant'&&!m.pending&&m.content&&<div className="message-actions"><button onClick={()=>copyAnswer(m.content)}>Copy</button><button onClick={()=>{const last=messages.findLast((x)=>x.role==='user');if(last)sendQuestion(last.content)}}>Regenerate</button><button onClick={()=>navigator.share?navigator.share({title:'Document chat',text:m.content}):copyAnswer(location.href)}>Share</button></div>}</div></div>)}
        <div ref={bottomRef}/>
      </div>
      <div className="composer-wrap">{error&&<div className="error-banner">{error}</div>}<div className="source-bar"><span className="document-status">Using:</span>{selected.length===0?<span className="source-chip">All ready documents</span>:<><span className="source-chip">{selected.length} selected</span>{selected.map((id)=><span key={id} className="source-chip">{documents.find((d)=>d.id===id)?.name||id}<button aria-label={`Remove ${documents.find((d)=>d.id===id)?.name||'document'} from prompt`} onClick={()=>setSelected(selected.filter((x)=>x!==id))}>×</button></span>)}<button className="ghost-button" onClick={()=>setSelected([])}>Clear all</button></>}{documents.filter((d)=>d.status==='ready').map((d)=><label key={d.id} className="source-chip"><input type="checkbox" checked={selected.includes(d.id)} onChange={(e)=>setSelected(e.target.checked?[...selected,d.id]:selected.filter((x)=>x!==d.id))}/>{d.name}</label>)}</div><div className="composer"><textarea value={question} onChange={(e)=>setQuestion(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendQuestion();}}} placeholder="Ask about your documents…"/><div className="composer-tools"><button className="send-button" onClick={()=>sendQuestion()} aria-label="Send">➤</button></div></div></div>
    </section>
  </main>;
}
