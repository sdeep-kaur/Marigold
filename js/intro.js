  // Decide synchronously, before `.app` below gets a chance to paint,
  // whether to show the intro at all -- avoids a flash of the real app
  // first on a first-ever launch, and skips it immediately on every launch
  // after that, or whenever reduced motion is requested.
  (function(){
    var el = document.getElementById("introOverlay");
    try{
      var seen = localStorage.getItem("marigold_intro_seen");
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if(!seen && !reduced){ el.classList.add("show"); return; }
    }catch(e){}
    el.style.display = "none";
  })();
