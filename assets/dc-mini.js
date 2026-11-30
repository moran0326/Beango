/* Tiny renderer for the Beango pages: {{holes}}, <sc-for>, <sc-if>, on* handlers. */
(function () {
  function lookup(scope, path) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path !== '' && !isNaN(Number(path))) return Number(path);
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, scope);
  }
  var WHOLE = /^\s*\{\{([^}]+)\}\}\s*$/;
  var ANY = /\{\{([^}]+)\}\}/g;
  function interp(str, scope) {
    return str.replace(ANY, function (_, p) { var v = lookup(scope, p); return v == null ? '' : String(v); });
  }
  function renderChildren(src, scope, out) {
    src.childNodes.forEach(function (n) { renderNode(n, scope, out); });
  }
  function renderNode(n, scope, out) {
    if (n.nodeType === 3) { out.appendChild(document.createTextNode(interp(n.nodeValue, scope))); return; }
    if (n.nodeType !== 1) return;
    var tag = n.tagName.toLowerCase();
    if (tag === 'sc-for') {
      var m = WHOLE.exec(n.getAttribute('list') || '');
      var list = m ? lookup(scope, m[1]) : [];
      var as = n.getAttribute('as') || 'item';
      (list || []).forEach(function (item, i) {
        var s = Object.create(scope); s[as] = item; s.$index = i;
        renderChildren(n, s, out);
      });
      return;
    }
    if (tag === 'sc-if') {
      var mv = WHOLE.exec(n.getAttribute('value') || '');
      if (mv && lookup(scope, mv[1])) renderChildren(n, scope, out);
      return;
    }
    var SVG = 'http://www.w3.org/2000/svg';
    var inSvg = tag === 'svg' || (out.nodeType === 1 && out.namespaceURI === SVG);
    var el = inSvg ? document.createElementNS(SVG, n.tagName) : document.createElement(tag);
    Array.prototype.forEach.call(n.attributes, function (a) {
      if (a.name.indexOf('hint-') === 0) return;
      var w = WHOLE.exec(a.value);
      if (/^on[a-z]+$/i.test(a.name) && w) {
        var fn = lookup(scope, w[1]);
        if (typeof fn === 'function') el.addEventListener(a.name.slice(2).toLowerCase(), fn);
        return;
      }
      el.setAttribute(a.name, interp(a.value, scope));
    });
    renderChildren(n, scope, el);
    out.appendChild(el);
  }
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p) {
    Object.assign(this.state, typeof p === 'function' ? p(this.state) : p);
    this.__render();
  };
  DCLogic.prototype.forceUpdate = function () { this.__render(); };
  window.DC = {
    mount: function (factory) {
      var Component = factory(DCLogic);
      var comp = new Component({});
      var tpl = document.getElementById('tpl').content;
      var app = document.getElementById('app');
      comp.__render = function () {
        var y = window.scrollY;
        var frag = document.createDocumentFragment();
        renderChildren(tpl, comp.renderVals() || {}, frag);
        app.replaceChildren(frag);
        window.scrollTo(0, y);
      };
      comp.__render();
      if (comp.componentDidMount) comp.componentDidMount();
    }
  };
})();
