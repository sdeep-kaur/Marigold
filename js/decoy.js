    // Decide synchronously, before this ever paints, whether Quick exit was
    // left engaged -- otherwise a reload (which phones trigger constantly on
    // their own: backgrounding, OS memory pressure, a stray pull-to-refresh)
    // would silently drop back to the real app with no trace that it had
    // ever been hidden, defeating the one feature this app most needs to be
    // reliable. The flag is written/cleared in showDecoy()/hideDecoy() below;
    // this block only ever restores whatever was last set, before paint.
    (function(){
      try{
        if(localStorage.getItem("marigold_decoy_active") !== "1") return;
      }catch(e){ return; }
      document.title = "Weather";
      document.getElementById("decoy").classList.add("active");
      ["header.top","main","#tabs"].forEach(function(sel){
        var el = document.querySelector(sel);
        if(el){ el.setAttribute("aria-hidden","true"); el.inert = true; }
      });
    })();
