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
 *   window.Dice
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
    /* Unfortunatelly webkit is stupid and can scroll `window` only by
     * `scrollBy` whilst to scroll a `div` we must set `scrollTop` and
     * `scrollLeft`.  Gecko can do both ways on everything. */
    if (window === toScroll) {
      toScroll.scrollBy(scrollX, scrollY);
    } else {
      toScroll.scrollLeft = toScroll.scrollLeft + scrollX
      toScroll.scrollTop  = toScroll.scrollTop  + scrollY
    }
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
FlipField.DEBUGON  = false;
FlipField.DEBUG    = function() {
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
DragDropImg.DEBUGON  = false;
DragDropImg.DEBUG    = function() {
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

Dice = {};
Dice.DEBUGON = false;
Dice.DEBUG   = function() {
  if (Dice.DEBUGON) console.log.apply(console, arguments);
};
Dice.mkdice  = function(sides) {
  return function() { return Math.ceil(Math.random() * sides) };
};
Dice.d4      = Dice.mkdice(4);
Dice.d6      = Dice.mkdice(6);
Dice.d8      = Dice.mkdice(8);
Dice.d10     = Dice.mkdice(10);
Dice.d12     = Dice.mkdice(12);
Dice.d20     = Dice.mkdice(20);
Dice.d100    = Dice.mkdice(100);
Dice.dexp    = function(exp) {
  /* Parses and evaluates dice expressions,
   * 2d4 -> two times roll d4
   * 2d6+7+1d8-3+1d12 -> two times 6, once d8, once d12, plus 7 minus 3 */
  Dice.DEBUG('Exp to parse:', exp);
  exp = exp.toLowerCase()
  exp = exp.replace(/^[\+\-\s]+/, '');
  exp = exp.replace(/[\+\-\s]+$/, '');
  Dice.DEBUG('Cleaned:', exp);
  var plus  = [];
  var minus = [];
  var regex = /([\-\+])([0-9d]+)/g;
  var match;
  while (match = regex.exec(s)) {
    if ('-' == match[1]) {
      minus.push(match[2]);
    } else if ('+' == match[1]) {
      plus.push(match[2]);
    } else {
      Dice.DEBUG('Bad match:', match);
    }
  }
  var parsed_plus = ''
  var parsed_minus = ''
  if (plus)
    var parsed_plus  =  plus.reduce(function(p, elem) { return p += '+'+elem});
  if (minus)
    var parsed_minus = minus.reduce(function(p, elem) { return p += '-'+elem});
  var parsed = parsed_plus + (minus ? '-' : '') + parsed_minus;
  Dice.DEBUG('Parsed as:', parsed)
  var eval_dice = function(elem) {
    if (-1 == elem.indexOf('d'))
      return Number(elem);  // not a dice
    var m = elem.match(/([0-9]+)d([0-9]+)/);
    var total = 0;
    var times = Number(m[1]);
    var sides = Number(m[2]);
    for (var i = 0; i < times; i++)
      total += Math.ceil(Math.random() * sides);
    Dice.DEBUG(elem, '->', total);
    return total;
  };
  Dice.DEBUG('Positives:', plus);
  Dice.DEBUG('Negatives:', minus);
  plus  = plus.map(eval_dice);
  minus = minus.map(eval_dice);
  Dice.DEBUG('Positives:', plus);
  Dice.DEBUG('Negatives:', minus);
  var sum = function(s, t) { return t + s };
  var totp = plus.reduce(sum, 0);
  var totm = minus.reduce(sum, 0);
  return totp - totm;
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

