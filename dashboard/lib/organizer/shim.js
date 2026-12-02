// Organizér — náhrada claude.use("db") z artefaktu Mise: stejné API (doc().set/onSnapshot, collection().get),
// data jdou do MojeBegina (/api/organizer). Board vybírá ?pro= v adrese.
(function(){
  var board=new URLSearchParams(location.search).get("pro")||"";
  var api="/api/organizer"+(board?"?pro="+encodeURIComponent(board):"");
  var sep=board?"&":"?";
  async function get(q){var r=await fetch(api+sep+q,{cache:"no-store",credentials:"same-origin"});if(!r.ok)throw new Error("HTTP "+r.status);return r.json()}
  function snap(id,v){return{id:id,exists:v!=null,data:function(){return v}}}
  var db={
    doc:function(path){return{
      set:async function(data){var r=await fetch(api,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:path,data:data})});if(!r.ok)throw new Error("Uložení selhalo ("+r.status+")")},
      onSnapshot:function(cb,err){var stop=false,last=null;async function tick(){if(stop)return;try{var j=await get("path="+encodeURIComponent(path));var key=JSON.stringify(j.data);if(key!==last){last=key;cb(snap(path.split("/").pop(),j.data))}}catch(e){if(err)err(e)}if(!stop)setTimeout(tick,document.hidden?60000:15000)}tick();return function(){stop=true}}
    }},
    collection:function(name){return{get:async function(){var j=await get("collection="+encodeURIComponent(name));return{docs:(j.docs||[]).map(function(d){return snap(d.id,d.data)})}}}}
  };
  window.claude={use:async function(n){if(n==="db")return db;throw new Error("není")}};
})();
