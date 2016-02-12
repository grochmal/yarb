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
 *   window.PageLinks
 */

KeepState = {};
KeepState.DEBUGON = false;
KeepState.DEBUG   = function() {
  if (KeepState.DEBUGON) console.log.apply(console, arguments);
};
KeepState.reset = function() {
  localStorage.clear();
};
KeepState.flip = function(elem, off) {
  if ('off' === off)
    localStorage.setItem(elem.id, 'off')
  else
    localStorage.removeItem(elem.id);
  KeepState.DEBUG(elem.id, off, localStorage);
};
KeepState.move = function(unitid, newField, oldField) {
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
KeepState.remove = function(unit) {
  field = unit.parentNode;
  localStorage.removeItem(field.id);
  KeepState.DEBUG('remove', field.id, localStorage);
};
KeepState.clear = function(flip, drop, allowDrop, move, remove) {
  /* localStorage is live, so we must convert it to
   * a kind of a static array before we can delete things, boooo... */
  var keys = [];
  for (var i = 0; i < localStorage.length; i++) {
    var key = localStorage.key(i);
    KeepState.DEBUG('Clear', key);
    if (key.match(/^field:\d+:\d+/))
      keys.push(key)
  }
  KeepState.DEBUG('All keys:', keys);
  keys.forEach(function(key) {
    if ('off' == localStorage[key]) {
      KeepState.DEBUG('flip', key);
      flip(document.getElementById(key), drop, allowDrop);
    } else {
      var field = document.getElementById(key);
      var unit  = document.getElementsByTagName('img')[0];
      KeepState.DEBUG(localStorage[key], 'killed at', key);
      remove(unit, key);
      localStorage.removeItem(key);
    }
  });
};
KeepState.draw = function(flip, drop, allowDrop, move, remove) {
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
    var unitid = localStorage[key];
    var unit   = document.getElementById(unitid);
    if (!unit) {
       unitid = 'misc-unknown-unit';
       unit   = document.getElementById('misc-unknown-unit');
    }
    KeepState.DEBUG(unitid, '->', key);
    move(unitid, document.getElementById(key));
  }
};

DragScroll = {};
DragScroll.DEBUGON = false;
DragScroll.DEBUG   = function() {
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
FlipField.DEBUGON = false;
FlipField.DEBUG   = function() {
  if (FlipField.DEBUGON) console.log.apply(console, arguments);
};
FlipField.flip = function(elem, drop, allowDrop) {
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
DragDropImg.DEBUGON = false;
DragDropImg.DEBUG   = function() {
  if (DragDropImg.DEBUGON) console.log.apply(console, arguments);
};
DragDropImg.selected = null;  /* TODO: keep track of a selected unit */
DragDropImg.mdownev  = function(ev) {
  // we need to stop propagation so that the drag scroll do not catch it.
  DragDropImg.DEBUG('mousedown at', ev.target);
  ev.stopPropagation();
};
DragDropImg.remove = function(unit, field) {
  if (!unit) console.log('cannot find unit at', field);
  else       unit.parentNode.removeChild(unit);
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
DragDropImg.move = function(unitid, field) {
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
DragDropImg.dropev = function(ev) {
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
Dice.mkdice = function(sides) {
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

PageLinks = {};
PageLinks.DEBUGON = true;
PageLinks.DEBUG   = function() {
  if (PageLinks.DEBUGON) console.log.apply(console, arguments);
};
PageLinks.showhide = function(id, display) {
  return function() {
    PageLinks.DEBUG(id, '->', display);
    document.getElementById(id).style.display = display;
  };
};
PageLinks.sBlur    = PageLinks.showhide('message-blur', 'block');
PageLinks.hBlur    = PageLinks.showhide('message-blur', 'none');
PageLinks.sMsg     = PageLinks.showhide('msg-msg', 'block');
PageLinks.hMsg     = PageLinks.showhide('msg-msg', 'none');
PageLinks.sReset   = PageLinks.showhide('reset-msg', 'block');
PageLinks.hReset   = PageLinks.showhide('reset-msg', 'none');
PageLinks.sUpload  = PageLinks.showhide('upload-msg', 'block');
PageLinks.hUpload  = PageLinks.showhide('upload-msg', 'none');
PageLinks.sSaveOrg = PageLinks.showhide('save-msg', 'block');
PageLinks.sSave    = function() {
  var data = JSON.stringify(localStorage);
  var url  = 'data:text/json;charset=utf8,'
  /* base64 cannot be used because most browsers still use UTF-16 for DOM
   * encodings (including `localStorage`) whilst URLs can only be in UTF-8.
   * A UTF-8 URL may kick in browser security measures against domain
   * obfuctation (yes, that's stupid on a data URL but happens), therefore
   * there is no good solution.  We use `encodeURIComponent` as it is less
   * common for browsers to have security issues with data URLs than random
   * users adding UTF-8 characters to `localStorage` for unknown reasons. */
  url += encodeURIComponent(data);
  var a      = document.getElementById('save-msg-save')
  a.download = 'yarb-' + Date.now().toString() + '.json';
  a.href     = url;
  PageLinks.sSaveOrg();
};
PageLinks.hSave  = PageLinks.showhide('save-msg', 'none');
PageLinks.sPause = PageLinks.showhide('pause-msg', 'block');
PageLinks.hPause = PageLinks.showhide('pause-msg', 'none');
PageLinks.sHelp  = PageLinks.showhide('help-msg', 'block');
PageLinks.hHelp  = PageLinks.showhide('help-msg', 'none');
PageLinks.sAbout = PageLinks.showhide('about-msg', 'block');
PageLinks.hAbout = PageLinks.showhide('about-msg', 'none');
PageLinks.mkPop  = function(id, showHideBlur, showHideMsg) {
  document.getElementById(id).addEventListener('click', function(ev) {
    ev.preventDefault();
    showHideBlur();
    showHideMsg();
  });
};
PageLinks.rndMsg = function() {
  var div = document.getElementById('fail-msg-text');
  while (div.firstChild) div.removeChild(div.firstChild);
  var args = Array.prototype.slice.call(arguments);
  args.forEach(function(arg) {
    var p = document.createElement('p');
    var t = document.createTextNode(arg);
    p.appendChild(t);
    div.appendChild(p);
  });
  PageLinks.sBlur();
  PageLinks.sMsg();
};
PageLinks.hideMsg = function() {
  PageLinks.hMsg();
  /* update the original fail message, do it by hand as it is faster */
  var div = document.getElementById('fail-msg-text');
  while (div.firstChild) div.removeChild(div.firstChild);
  var p = document.createElement('p');
  var t = document.createTextNode('This failure message was called without ' +
          'a meaningful error description.  Therefore yes, YARB just failed ' +
          'at displaying an error message.');
  p.appendChild(t);
  div.appendChild(p);
  p = document.createElement('p');
  t = document.createTextNode('Please dismiss it with the button below, and ' +
      'report this error at ');
  p.appendChild(t);
  var a = document.createElement('a');
  a.setAttribute('target', '_blank');
  a.setAttribute('href', 'https://bitbucket.org/grochmal/yarb');
  t = document.createTextNode('the YARB project page');
  a.appendChild(t);
  p.appendChild(a);
  t = document.createTextNode('.');
  p.appendChild(t);
  div.appendChild(p);
  p = document.createElement('p');
  t = document.createTextNode('Thank you.');
  p.appendChild(t);
  div.appendChild(p);
};
PageLinks.reset = function() {
  PageLinks.DEBUG('RESET taking place');
  KeepState.clear( FlipField.flip, DragDropImg.dropev, DragDropImg.allowev
                 , DragDropImg.move, DragDropImg.remove );
  PageLinks.hReset();
};
PageLinks.uploadAnim = function() {
  PageLinks.DEBUG('Animation starts');
  PageLinks.uploading = true;
};
PageLinks.uploadStop = function() {
  PageLinks.DEBUG('Animation ends');
  PageLinks.uploading = false;
};
PageLinks.uploading = false;
PageLinks.upload = function() {
  PageLinks.DEBUG('UPLOAD taking place');
  if (PageLinks.uploading) return;
  PageLinks.uploadAnim();
  var input = document.getElementById('upload-file');
  var file  = null;
  if (input.files.length > 0) {
    file = input.files[0];
    PageLinks.DEBUG('Will read', file.name);
    PageLinks.DEBUG('MIME', file.type);
  } else {
    PageLinks.hUpload();
    PageLinks.uploadStop();
    PageLinks.rndMsg('You must select a file to upload.');
    return;
  }
  var reader = new FileReader();
  reader.addEventListener('load', function(ev) {
    PageLinks.uploadStop();
    PageLinks.DEBUG('Parsing file');
    try {
      var storage = JSON.parse(reader.result);
    } catch (e) {
      PageLinks.hUpload();
      PageLinks.rndMsg('Could not parse file:', e.toString());
      return;
    }
    var keys = [];
    for (var key in storage) {
      PageLinks.DEBUG('Key:', key);
      if (key.match(/^field:\d+:\d+/))
        keys.push(key);
    }
    if (0 == keys.length) {
      PageLinks.hUpload();
      PageLinks.rndMsg('File does not contain meaningful data or is empty, ' +
                       'i will not update the board');
      return;
    }
    PageLinks.DEBUG('Clearing and redrawing');
    KeepState.clear( FlipField.flip, DragDropImg.dropev, DragDropImg.allowev
                   , DragDropImg.move, DragDropImg.remove );
    keys.forEach(function(key) {
      localStorage.setItem(key, storage[key]);
    });
    KeepState.draw( FlipField.flip, DragDropImg.dropev, DragDropImg.allowev
                  , DragDropImg.move, DragDropImg.remove );
    PageLinks.hUpload();
  });
  reader.readAsText(file);
};
PageLinks.save = function() {
  PageLinks.DEBUG('SAVE taking place');
  // not much to do here, the link was already created by `PageLinks.sSave`
  PageLinks.hSave();
};
PageLinks.checkFields = function(rows, cols) {
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]
    for (var j = 0; j < cols.length; j++) {
      var c       = cols[j];
      var field   = 'field:'+r+':'+c;
      var content = localStorage.getItem(field);
      PageLinks.DEBUG('Check', field, '=>', content);
      if (content && 'off' !== content) return field;
    }
  }
  return false;
};
PageLinks.moveRow = function() {};
PageLinks.moveCol = function() {};
PageLinks.mkArrow = function(id, dir, nextR, nextC, lastR, lastC, size) {
  document.getElementById(id).addEventListener('click', function(ev) {
    // range(3) -> [0,1,2]
    range = function(x) {
      return Array.apply(null, Array(x)).map(function(_,i) {return i;});
    };
    ev.preventDefault();
    PageLinks.DEBUG('MOVE board', dir);
    var lastEmpty = true;
    if (null != lastR) lastEmpty = PageLinks.checkFields([lastR], range(size));
    if (null != lastC) lastEmpty = PageLinks.checkFields(range(size), [lastC]);
    if (lastEmpty) {
      PageLinks.rndMsg('Cannot move ' + dir + ', there is a figure ' +
                       'at the other side of the board.  Remove the ' +
                       'figure at ' + lastEmpty + ' (field:row:column) ' +
                       'to more the board ' + dir + '.');
      return;
    };
    /* TODO: actual movement */
  });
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
  PageLinks.mkPop('pause-link',      PageLinks.sBlur, PageLinks.sPause);
  PageLinks.mkPop('pause-x-close',   PageLinks.hBlur, PageLinks.hPause);
  PageLinks.mkPop('pause-msg-close', PageLinks.hBlur, PageLinks.hPause);
  PageLinks.mkPop('help-link',       PageLinks.sBlur, PageLinks.sHelp);
  PageLinks.mkPop('help-x-close',    PageLinks.hBlur, PageLinks.hHelp);
  PageLinks.mkPop('help-msg-close',  PageLinks.hBlur, PageLinks.hHelp);
  PageLinks.mkPop('about-link',      PageLinks.sBlur, PageLinks.sAbout);
  PageLinks.mkPop('about-x-close',   PageLinks.hBlur, PageLinks.hAbout);
  PageLinks.mkPop('about-msg-close', PageLinks.hBlur, PageLinks.hAbout);

  PageLinks.mkPop('reset-link',     PageLinks.sBlur, PageLinks.sReset);
  PageLinks.mkPop('reset-x-close',  PageLinks.hBlur, PageLinks.hReset);
  PageLinks.mkPop('upload-link',    PageLinks.sBlur, PageLinks.sUpload);
  PageLinks.mkPop('upload-x-close', PageLinks.hBlur, PageLinks.hUpload);
  PageLinks.mkPop('save-link',      PageLinks.sBlur, PageLinks.sSave);
  PageLinks.mkPop('save-x-close',   PageLinks.hBlur, PageLinks.hSave);

  PageLinks.mkPop('msg-x-close',   PageLinks.hBlur, PageLinks.hideMsg);
  PageLinks.mkPop('msg-msg-close', PageLinks.hBlur, PageLinks.hideMsg);

  PageLinks.mkPop('reset-msg-reset',  PageLinks.hBlur, PageLinks.reset);
  PageLinks.mkPop('reset-msg-cancel', PageLinks.hBlur, PageLinks.hReset);

  PageLinks.mkPop('upload-msg-upload', PageLinks.hBlur, PageLinks.upload);
  PageLinks.mkPop('upload-msg-cancel', PageLinks.hBlur, PageLinks.hUpload);

  // we cannot prevent default when saving the file
  var save = document.getElementById('save-msg-save')
  save.addEventListener('click', function(ev) {
    PageLinks.hBlur();
    PageLinks.save();
  });
  PageLinks.mkPop('save-msg-cancel', PageLinks.hBlur, PageLinks.hSave);

  // (id, dir, nextR, nextC, lastR, lastC, size)
  PageLinks.mkArrow('go-left-link',  'left',   0,  1, null,   15, 16);
  PageLinks.mkArrow('go-right-link', 'right',  0, -1, null,    0, 16);
  PageLinks.mkArrow('go-up-link',    'up',     1,  0,   15, null, 16);
  PageLinks.mkArrow('go-down-link',  'down',  -1,  0,    0, null, 16);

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

