/* YARB - Yet another RPG board
 *
 * Copyright (C) 2016 Michal Grochmal
 *
 * This page is free software, and is distributed under the terms of the GNU
 * General Public License version 3 or (at your option) any later version.
 */

/* All javascript here is encapsulated into mini-libraries,
 * the global namespace names used are:
 *   window.KeepState
 *   window.DragScroll
 *   window.FlipField
 *   window.DragDropImg
 *   window.Dice
 *   window.EnumFields
 */

KeepState = {};
KeepState.DEBUGON = false;
KeepState.DEBUG   = function() {
  if (KeepState.DEBUGON) console.log.apply(console, arguments);
};
KeepState.reset   = function() {
  localStorage.clear();
};
KeepState.flip    = function(elem, off) {
  if ('off' === off)
    localStorage.setItem(elem.id, 'off')
  else
    localStorage.removeItem(elem.id);
  KeepState.DEBUG(elem.id, off, localStorage);
};
KeepState.move    = function(unitid, newField, oldField) {
  var oldid = '';
  if (oldField) {
    oldid = oldField.id;
    localStorage.removeItem(oldid);
  }
  var unitType = unitid.split(':')[0];
  KeepState.DEBUG(unitType, oldid, '->', newField.id);
  localStorage.setItem(newField.id, unitType);
  KeepState.DEBUG(localStorage);
};
KeepState.remove  = function(unit) {
  field = unit.parentNode;
  localStorage.removeItem(field.id);
  KeepState.DEBUG('remove', field.id, localStorage);
};
KeepState.draw    = function(flip, drop, allowDrop, move, remove) {
  for (var i = 0; i < localStorage.length; i++) {
    var key = localStorage.key(i);
    KeepState.DEBUG('Process:', key);
    if (!key.match(/^field:\d+:\d+/))
      continue;
    if ('off' == localStorage[key]) {
      KeepState.DEBUG('flip', key);
      flip(document.getElementById(key), drop, allowDrop);
      continue;
    }
    var unit = document.getElementById(localStorage[key]);
    if (!unit) unit = document.getElementById('misc-unknown-unit');
    KeepState.DEBUG(localStorage[key], '->', key);
    move(localStorage[key], document.getElementById(key));
  }
};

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
FlipField.flip     = function(elem, drop, allowDrop) {
  if ('nocolordiv' == elem.className) {
    if (allowDrop) elem.addEventListener('dragover', allowDrop);
    elem.className = 'colordiv';
    KeepState.flip(elem, 'on')
  } else {
    if (0 == elem.getElementsByTagName('img').length) {
      if (allowDrop) elem.removeEventListener('dragover', allowDrop);
      elem.className = 'nocolordiv';
      KeepState.flip(elem, 'off')
    } else {
      console.log(elem, ': field not empty');
    }
  }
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
    FlipField.flip(elem, drop, allowDrop);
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
DragDropImg.remove   = function(unit) {
  unit.parentNode.removeChild(unit);
};
DragDropImg.rclickev = function(ev) {
  DragDropImg.DEBUG('right click at', ev.target);
  ev.preventDefault();
  ev.stopPropagation();
  KeepState.remove(ev.target);
  DragDropImg.remove(ev.target);
};
DragDropImg.dragstev = function(ev) {
    DragDropImg.DEBUG('dragstart at', ev.target);
    ev.dataTransfer.setData('text', ev.target.id);
};
DragDropImg.move     = function(unitid, field) {
  var toDrop   = document.getElementById(unitid);
  var oldField = null;
  if (-1 === unitid.indexOf(':')) {
    /* we are dropping a new figure on the field,
     * find a new id for it and clone */
    DragDropImg.DEBUG('we need to clone id', unitid);
    var i = 0;
    do {
      var newid  = unitid + ':' + i;
      var exists = document.getElementById(unitid + ':' + i);
      i++;
    } while (exists);
    var clone = document.getElementById(unitid).cloneNode(true);
    DragDropImg.DEBUG('old id', clone.id);
    clone.id = newid;
    DragDropImg.DEBUG('new id', clone.id);
    clone.addEventListener('mousedown',   DragDropImg.mdownev);
    clone.addEventListener('dragstart',   DragDropImg.dragstev);
    clone.addEventListener('contextmenu', DragDropImg.rclickev);
    toDrop = clone;
  } else {
    oldField = document.getElementById(unitid).parentNode;
  }
  KeepState.move(unitid, field, oldField);
  field.appendChild(toDrop);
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
  DragDropImg.move(data, ev.target);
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
Dice.dexp    = function(exp, upd) {
  /* Parses and evaluates dice expressions,
   * 2d4 -> two times roll d4
   * 2d6+7+1d8-3+1d12 -> two times 6, once d8, once d12, plus 7 minus 3 */
  Dice.DEBUG('Exp to parse:', exp);
  exp = exp.toLowerCase();
  exp = exp.replace(/^\s+/, '');
  var negate = false;
  if (exp.match(/^-\d/))  // if there is a minus in front, keep it
    negate = true;
  exp = exp.replace(/^[\+\-\s]+/, '');
  exp = exp.replace(/[\+\-\s]+$/, '');
  if (negate) exp = '-' + exp;
  else        exp = '+' + exp;
  Dice.DEBUG('Cleaned:', exp);
  var plus  = [];
  var minus = [];
  var regex = /([\-\+])([0-9d]+)/g;
  var match;
  while (match = regex.exec(exp)) {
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
  if (0 < plus.length)
    var parsed_plus  =  plus.reduce(function(p, elem) { return p += '+'+elem});
  if (0 < minus.length)
    var parsed_minus = minus.reduce(function(p, elem) { return p += '-'+elem});
  var parsed = parsed_plus + (0 < minus.length ? '-' : '') + parsed_minus;
  Dice.DEBUG('Parsed as:', parsed)
  if (upd)
    upd(parsed);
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
Dice.rolld = function(link, dice, result, max, exp, upd) {
  link.addEventListener('click', function(ev) {
    ev.preventDefault();
    var arg = null;
    if (exp)
      arg = exp.value;
    var ret = dice(arg, upd);
    result.textContent = '0';
    setTimeout(function() { result.textContent = String(ret % max) }, 300);
  });
};
Dice.mdownev = function(ev) {
  // we need to stop propagation so that the drag scroll do not catch it.
  Dice.DEBUG('mousedown at', ev.target);
  ev.stopPropagation();
};
Dice.iptreg = function(input) {
  input.addEventListener('mousedown', Dice.mdownev);
};

EnumFields = {}
EnumFields.DEBUGON = false;
EnumFields.DEBUG   = function() {
  if (EnumFields.DEBUGON) console.log.apply(console, arguments);
};
EnumFields.enumfld = function(base, prefix, size, fieldClass) {
  var allFields = document.getElementsByClassName(fieldClass);
  for (var i = 0; i < allFields.length; i++) {
    var col = i % size;
    var row = (i - col) / size;
    var id  = prefix + ':' + String(row) + ':' + String(col);
    EnumFields.DEBUG('Elem', i, 'id', id);
    allFields[i].id = id;
  }
};

window.addEventListener('load', function(ev) {
  DragScroll.register(document.getElementById('left-pane'));
  DragScroll.register(document.getElementById('footer'));
  DragScroll.register(document.getElementById('main-page'), window);
  EnumFields.enumfld( document.getElementById('board')
                    , 'field', 16, 'colordiv' );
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
  Dice.iptreg(document.getElementById('dice-input'));
  Dice.rolld( document.getElementById('dice-d4'),   Dice.d4
            , document.getElementById('result-d4'),      10 );
  Dice.rolld( document.getElementById('dice-d6'),   Dice.d6
            , document.getElementById('result-d6'),      10 );
  Dice.rolld( document.getElementById('dice-d8'),   Dice.d8
            , document.getElementById('result-d8'),      10 );
  Dice.rolld( document.getElementById('dice-d10'),  Dice.d10
            , document.getElementById('result-d10'),     100 );
  Dice.rolld( document.getElementById('dice-d12'),  Dice.d12
            , document.getElementById('result-d12'),     100 );
  Dice.rolld( document.getElementById('dice-d20'),  Dice.d20
            , document.getElementById('result-d20'),     100 );
  Dice.rolld( document.getElementById('dice-d100'), Dice.d100
            , document.getElementById('result-d100'),    1000 );
  Dice.rolld( document.getElementById('dice-dexp'), Dice.dexp
            , document.getElementById('result-dexp'),    1000
            , document.getElementById('dice-input'), function(upd) {
              document.getElementById('dexp-parsed').textContent = upd;
            });
  /* This keeps the state in localStorage,
   * the 'beforeunload' event is not needed anmore. */
  KeepState.draw( FlipField.flip, DragDropImg.dropev, DragDropImg.allowev
                , DragDropImg.move, DragDropImg.remove );
  /*addEventListener('beforeunload', function(ev) {
    // this is not displayed anymore in most browsers
    var confirmation = 'wow!'
    ev.returnValue = confirmation;  // Gecko, Trident, Chrome 34+
    return confirmation;            // Gecko, WebKit, Chrome <34
  });*/
})

