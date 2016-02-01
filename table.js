/* YARB - Yet another RPG board
 *
 * Copyright (C) 2016 Michal Grochmal
 *
 * This page is free software, and is distributed under the terms of the GNU
 * General Public License version 3 or (at your option) any later version.
 */

/* All javascript here is encapsulated into mini-libraries,
 * the global namespace names used are:
 *   window.DragScroll
 *   window.FlipField
 *   window.DragDropImg
 */

DragScroll = {};
DragScroll.DEBUGON   = false;
DragScroll.DEBUG     = function() {
  if (DragScroll.DEBUGON) console.log.apply(console, arguments);
};
DragScroll.mousedown = false;
DragScroll.mouseX    = 0;
DragScroll.mouseY    = 0;
DragScroll.register  = function(elem, toScroll) {
  if (!elem) {
    console.log(elem, ': no such element');
    return;
  }
  if (!toScroll) toScroll = elem;
  elem.addEventListener('mousedown', function(ev) {
    DragScroll.DEBUG('mousedown at', elem.id);
    DragScroll.mousedown = true;
    DragScroll.mouseX    = ev.screenX;
    DragScroll.mouseY    = ev.screenY;
    /* Prevent default removes the possibility to drag images,
     * this is because 'mousedown' happens before 'drag'.  The workaround
     * is to register a 'mousedown' listener with stopPropagation on
     * all children that are meant to be draggable.
     */
    ev.preventDefault();
  });
  var scrollElem = function(screenX, screenY) {
    scrollX = DragScroll.mouseX - screenX;  // reverse scrolling for good
    scrollY = DragScroll.mouseY - screenY;  // click and feel
    DragScroll.DEBUG(scrollX, scrollY);
    toScroll.scrollBy(scrollX, scrollY);
    DragScroll.mouseX = screenX;
    DragScroll.mouseY = screenY;;
  };
  var endOfScroll = function(ev) {
    DragScroll.DEBUG('mouseleave/up at', elem.id);
    if (DragScroll.mousedown) scrollElem(ev.screenX, ev.screenY);
    DragScroll.mousedown = false;
    DragScroll.mouseX    = 0;
    DragScroll.mouseY    = 0;
  };
  elem.addEventListener('mouseleave', endOfScroll);
  elem.addEventListener('mouseup',  endOfScroll);
  elem.addEventListener('mousemove', function(ev) {
    DragScroll.DEBUG('mousemove at', elem.id, DragScroll.mousedown);
    if (DragScroll.mousedown) scrollElem(ev.screenX, ev.screenY);
  });
};

FlipField = {};
FlipField.DEBUGON   = false;
FlipField.DEBUG     = function() {
  if (FlipField.DEBUGON) console.log.apply(console, arguments);
};
FlipField.register = function(elem, drop, allowDrop) {
  if (!elem) {
    console.log(elem, ': no such element');
    return;
  }
  if (drop)      elem.addEventListener('drop',     drop);
  if (allowDrop) elem.addEventListener('dragover', allowDrop);
  // close over elem, a little nicer than using ev.target
  elem.addEventListener('contextmenu', function(ev) {
    FlipField.DEBUG('right click at', elem);
    if ('nocolordiv' == elem.className) {
      if (allowDrop) elem.addEventListener('dragover', allowDrop);
      elem.className = 'colordiv';
    } else {
      if (0 == elem.getElementsByTagName('img').length) {
        if (allowDrop) elem.removeEventListener('dragover', allowDrop);
        elem.className = 'nocolordiv';
      } else {
        console.log(elem, ': field not empty');
      }
    }
    ev.preventDefault();
  });
};

DragDropImg = {};
DragDropImg.DEBUGON   = false;
DragDropImg.DEBUG     = function() {
  if (DragDropImg.DEBUGON) console.log.apply(console, arguments);
};
DragDropImg.mdownev  = function(ev) {
  // we need to stop propagation so that the drag scroll do not catch it.
  DragDropImg.DEBUG('mousedown at', ev.target);
  ev.stopPropagation();
};
DragDropImg.rclickev = function(ev) {
  DragDropImg.DEBUG('right click at', ev.target);
  ev.preventDefault();
  ev.stopPropagation();
  ev.target.parentNode.removeChild(ev.target);
};
DragDropImg.dragstev = function(ev) {
    DragDropImg.DEBUG('dragstart at', ev.target);
    ev.dataTransfer.setData('text', ev.target.id);
};
DragDropImg.dropev   = function(ev) {
  DragDropImg.DEBUG('drop at', ev.target);
  ev.preventDefault();
  if (  'unit-image' == ev.target.className
     || 0 < ev.target.getElementsByClassName('unit-image').length) {
    /* There is an element here already, ignore.
     * Note that the target may be the image itself which is holding
     * the place, and the event simply propagated to this handler. */
    console.log('field occupied');
    return;
  }
  var data = ev.dataTransfer.getData('text');
  var toDrop = document.getElementById(data);
  if (-1 === data.indexOf(':')) {
    /* we are dropping a new figure on the field,
     * find a new id for it and clone */
    DragDropImg.DEBUG('we need to clone id', data);
    var i = 0;
    do {
      var newid  = data + ':' + i;
      var exists = document.getElementById(data + ':' + i);
      i++;
    } while (exists);
    var clone = document.getElementById(data).cloneNode(true);
    DragDropImg.DEBUG('old id', clone.id);
    clone.id = newid;
    DragDropImg.DEBUG('new id', clone.id);
    clone.addEventListener('mousedown',   DragDropImg.mdownev);
    clone.addEventListener('dragstart',   DragDropImg.dragstev);
    clone.addEventListener('contextmenu', DragDropImg.rclickev);
    toDrop = clone;
  }
  ev.target.appendChild(toDrop);
};
DragDropImg.allowev  = function(ev) {
  DragDropImg.DEBUG('dragover at', ev.target);
  ev.preventDefault();
};
DragDropImg.register = function(elem) {
  if (!elem) {
    console.log(elem, ': no such element');
    return;
  }
  elem.addEventListener('mousedown', DragDropImg.mdownev);
  elem.addEventListener('dragstart', DragDropImg.dragstev);
};

window.addEventListener('load', function(ev) {
  DragScroll.register(document.getElementById('left-pane'));
  DragScroll.register(document.getElementById('footer'));
  DragScroll.register(document.getElementById('main-page'), window);
  var colorFields = document.getElementsByClassName('colordiv');
  for (var i = 0; i < colorFields.length; i++) {
    FlipField.register( colorFields[i]
                      , DragDropImg.dropev
                      , DragDropImg.allowev
                      );
  }
  var unitImages = document.getElementsByClassName('unit-image')
  for (var i = 0; i < unitImages.length; i++) {
    DragDropImg.register(unitImages[i]);
  }
  // this is annoying when testing
  /*addEventListener('beforeunload', function(ev) {
    // this is not displayed anymore in most browsers
    var confirmation = 'wow!'
    ev.returnValue = confirmation;  // Gecko, Trident, Chrome 34+
    return confirmation;            // Gecko, WebKit, Chrome <34
  });*/
})

