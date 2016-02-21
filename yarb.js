/* YARB - Yet another RPG board
 *
 * Copyright (C) 2016 Michal Grochmal
 *
 * This page is free software, and is distributed under the terms of the GNU
 * General Public License version 3 or (at your option) any later version.
 */

/* All javascript here is encapsulated into micro-libraries,
 * the global namespace names used are:
 *   `window.FiFi`       - global object for linkage between libs
 *   `window.KeepState`  - wrapper over `localStorage` and utilities
 *   `window.DragScroll` - scroll by dragging (plus mobile workarounds)
 *   `window.EnumFields` - generate IDs for all fields
 *   `window.YarbField`  - flip the fields on the board
 *   `window.YarbFigure` - drag, drop and selection of figures
 *   `window.MoveBoard`  - moves the board out of the 16 fields limit
 *   `window.Dice`       - generate results for rolling dice
 *   `window.PageLinks`  - interface between the above and page anchors
 *   `window.Test`       - simple unit tests for the most crucial functions
 *
 * The naming convention used in the micro-libraries follow:
 *   `board` - The main pane containing `fields`.
 *   `field` - A single field with an ID, it may `face` `on` or `off` and it
 *             may contain a `figure`.
 *   `face` - The face of a `field`, fields containing `figures` are always
 *             `on`.
 *   `flip` - Act of changing the `face` of a `field`.
 *   `garrison` - The left pane containing several `figures`.
 *   `figure` - The image of a character or monster, figures in the `garrison`
 *              are copied when placed on the `board` but figures dragged on
 *              the `board` itself are `moved` between `fields`.
 *   `move` - The act of dragging or `selecting` and placing a `figure` on the
 *            `board`, moving from the `garrison` copies the `figure`.
 *   `remove` - Act of removing a `figure` from the board.
 *   `show` - The act of displaying a popup message.
 *   `hide` - The act of hiding a currently displayed popup message.
 *   `combat` - Typical use of YARB in tabletop RPG games, although other
 *              `scenes` may benefit from the use of YARB.
 *   `scene` - The current state of YARB, representing a piece of `combat`
 *             or other tabletop RPG even that benefits from spatial
 *             representation.
 */

// let's hope this does not break yet another shitty mobile browser
'use strict';

/* `FiFi` (fields and figures) is a global object that holds the correct way of
 * modifying the display.  At the beginning `FiFi` contains default values for
 * the HTML properties and `null` placeholders for the objects that modify the
 * HTML.  The `null` placeholders are later filled by objects that perform the
 * work on the internal state of YARB (`KeepState`) and on the HTML display.
 * These objects often reference the default HTML properties in `FiFi`,
 * therefore changing these default properties will have immediate impact.
 *
 * An elegant way of using `FiFi` is to use it as a placeholder in all places
 * where display and state modification is needed, and only fill in the
 * modifying objects when all state is ready for user interaction; this is a
 * form of late binding and allows objects to use all functionality before it
 * becomes available.  Of course, it is important to delay any work on the
 * display to after all modifying objects are bound.
 */
var FiFi = {};
FiFi.EVDEBUGON = false;  // debug for event listeners
FiFi.EVDEBUG   = function() {
  if (FiFi.EVDEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['FiFi.EVENT:'].concat(args));
  }
};
FiFi.fieldIdPrefix      = 'field';
FiFi.figureClass        = 'unit-image';
FiFi.figureUnknown      = 'misc-unknown-unit'
FiFi.fieldOnClass       = 'colordiv';
FiFi.fieldOffClass      = 'nocolordiv';
FiFi.figSelectedClass   = 'unit-image selected-unit';
FiFi.figDeselectedClass = 'unit-image';
FiFi.f = null;  // f.flipField(field, [forceOff]) : flip field
FiFi.m = null;  // m.mvFig(figure, field)         : move figure between fields
FiFi.r = null;  // r.rmFig(figure, field)         : remove figure from field
FiFi.i = null;  // i.isSelected([figure])         : is figure selected?
FiFi.s = null;  // s.select(figure)               : select the figure
FiFi.d = null;  // d.deselect([figure])           : deselect figure
FiFi.e = null;  // e.rndMsg(x, y, ...)            : displays an error message

/* `KeepState` is a wrapper over `localStorage`, its functions shall be called
 * by all other micro-libraries when updating any state that needs to be saved.
 * This also means that no other library shall call any `localStorage`
 * routines, which, in the long term, may allow for the use of different kinds
 * of storage.
 *
 * `KeepState` also contains functions to clear and draw the entire board,
 * these are needed if the entire state of the board was updated.
 *
 * The storage uses IDs of the form `field:row:column` where row and column
 * counts start at zero (e.g. field:2:6 for 3rd row and 7th column).  Passing
 * fields without an ID component to `KeepState` is likely to break it.
 */
var KeepState = {};
KeepState.DEBUGON = false;
KeepState.DEBUG   = function() {
  if (KeepState.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['KeepState:'].concat(args));
  }
};
KeepState.isField = function(id) {
  var re = new RegExp('^' + FiFi.fieldIdPrefix + ':\\d+:\\d+$');
  return !!re.exec(id);
};
KeepState.isOff = function(fieldID) {
  return 'off' === localStorage.getItem(fieldID);
};
KeepState.isEmpty = function(fieldID) {
  return null === localStorage.getItem(fieldID);
};
KeepState.isTaken = function(fieldID) {
  return !( KeepState.isEmpty(fieldID) || KeepState.isOff(fieldID) );
};
KeepState.mkFieldID = function(row, col) {
  return FiFi.fieldIdPrefix + ':' + String(row) + ':' + String(col);
};
// whether a figure (identified by `id`) is out of the garrison
KeepState.figureOut = function(id) {
  return id.match(/^[\w\-]+:\d+$/);
};
// if a field is taken, gets the figure that resides there
KeepState.figureOnField = function(field) {
  return field.getElementsByClassName(FiFi.figureClass)[0];
};
// helpers for event listeners to determine what they fired at
KeepState.isElemFigure = function(elem) {
  return FiFi.figureClass == elem.className;
};
KeepState.isElemField = function(elem) {
  return KeepState.isField(elem.id);
};
/* The id of a figure outside of the garrison contains a colon and a number
 * which makes the distinction between different figures of the same type on
 * the board.  HTML ids must be unique in the document, therefore no two
 * figures may have the same number.  Note that the full id is not saved to the
 * internal state (only the figure type, the part before the colon, is saved),
 * therefore reloading the page may shuffle id numbers.  Yet, if this function
 * is used for all figure placements and moves, it will ensure that all ids are
 * unique. */
KeepState.genID = function(figureID) {
  if (KeepState.figureOut(figureID))
    figureID = figureID.slice(0, figureID.indexOf(':'));
  var i = 0;
  do {
    var newID  = figureID + ':' + i;
    var exists = document.getElementById(newID);
    i++;
  } while (exists);
  return newID;
};
KeepState.reset = function() {
  localStorage.clear();
};
// clears the field from any previous state
KeepState.clearField = function(field) {
  localStorage.removeItem(field.id);
};
// wrapper, we might use some other kind of storage someday
KeepState.stringify = function() {
  return JSON.stringify(localStorage);
};
/* Flips the face of a field in the storage, does *not* check whether the field
 * is empty.  The face can be forced by passing the second parameter, this is
 * needed for the case when the board is drawn for the first time and the HTML
 * and the storage are in an inconsistent state to each other. */
KeepState.flipField = function(field, face) {
  if (!face) {
    if (KeepState.isOff(field.id)) face = 'on';
    else                           face = 'off';
  }
  if ('off' === face)
    localStorage.setItem(field.id, 'off');
  else
    localStorage.removeItem(field.id);
  KeepState.DEBUG(field.id, face, localStorage);
};
/* moves whatever storage content is on field `orig` to field `dest`,
 * does *not* check whether the `dest` field is taken or off */
KeepState.switch = function(orig, dest) {
  var content = localStorage.getItem(orig.id);
  if (content)  localStorage.setItem(dest.id, content);
  else          localStorage.removeItem(dest.id);
};
/* moves a figure from one field to another in the storage,
 * does *not* check whether the destination field is on */
KeepState.mvFig = function(figure, origField, destField) {
  var origID = '';
  if (origField) {
    origID = origField.id;
    localStorage.removeItem(origID);
  }
  var unitType = figure.id.split(':')[0];
  KeepState.DEBUG(unitType, origID, '->', destField.id);
  localStorage.setItem(destField.id, unitType);
  KeepState.DEBUG(localStorage);
};
// removes a figure on the board from the storage
KeepState.rmFig = function(figure, field) {
  var check = figure.parentNode;
  if (check.id != field.id)  // trivial assertion
    console.log('Removing the wrong figure:', field.id, check.id);
  localStorage.removeItem(field.id);
  KeepState.DEBUG('remove', field.id, localStorage);
};
/* Helper functions to add or remove several listeners in a clean way.
 * A `listeners` parameter shall be an object as follows:
 *  { 'event' : function() {...}
 *  , 'drag'  : function() {...}
 *  , 'click' : function() {...}
 *  } */
KeepState.addListeners = function(elem, listeners) {
  for (var evl in listeners) {
    KeepState.DEBUG(elem.id, 'add', evl);
    elem.addEventListener(evl, listeners[evl]);
  }
};
KeepState.delListeners = function(elem, listeners) {
  for (var evl in listeners) {
    KeepState.DEBUG(elem.id, 'del', evl);
    elem.removeEventListener(evl, listeners[evl]);
  }
};
/* Helper function that clears all storage of field:row:column IDs.
 * It uses `FiFi` to clear the display while clearing the storage.
 * Once finished `KeepState.clear` shall leave both the storage and
 * board clean of any Yarb state.  `localStorage` identifiers from other
 * sources are kept. */
KeepState.clear = function() {
  /* `localStorage` is live, so we must convert it to
   * some kind of static array before we can delete things, boooo... */
  var keys = [];
  for (var i = 0; i < localStorage.length; i++) {
    var key = localStorage.key(i);
    KeepState.DEBUG('May clear:', key);
    if (KeepState.isField(key))
      keys.push(key);
  }
  KeepState.DEBUG('All keys to clear:', keys);
  keys.forEach(function(fieldID) {
    var field  = document.getElementById(fieldID);
    if (KeepState.isOff(fieldID)) {
      KeepState.DEBUG('clear -> flip', fieldID);
      // flipField calls us back for storage cleaning
      FiFi.f.flipField(field, false);
    } else {
      var figure = KeepState.figureOnField(field);
      KeepState.DEBUG(localStorage.getItem(fieldID), 'killed at', fieldID);
      // rmFig calls us back for storage cleaning
      FiFi.r.rmFig(figure, field);
    }
  });
};
/* Helper function that draws the storage state on the board by means of
 * callbacks in the `FiFi` object.  It does not account for clearing the board
 * beforehand, therefore if a full redraw is needed `KeepState.clear` must be
 * called beforehand. */
KeepState.draw = function() {
  for (var i = 0; i < localStorage.length; i++) {
    var key = localStorage.key(i);
    KeepState.DEBUG('Process:', key);
    if (!KeepState.isField(key))
      continue;
    var field = document.getElementById(key);
    if (KeepState.isOff(key)) {
      KeepState.DEBUG('draw -> flip', field);
      // flipField calls us back for storage cleaning
      FiFi.f.flipField(field, true);
      continue;
    }
    var unitType = localStorage.getItem(key);
    var figure   = document.getElementById(unitType);
    if (!figure) {
       unitType = FiFi.figureUnknown;
       figure   = document.getElementById(unitType);
       localStorage.setItem(key, unitType);
    }
    KeepState.DEBUG(unitType, '->', key);
    // mvFig calls us back for storage cleaning
    FiFi.m.mvFig(figure, field);
  }
};
/* Filter out object keys that cannot be understood as fields.  This is a
 * security measure, if someone provides us with an object we do not know its
 * keys and therefore we definitely shall not update `localStorage` with a
 * bunch of random values.  It might appear to be a useless measure since
 * nothing in this file will use `localStorage` keys that are not proper
 * fields, yet this might not be the only file loaded on some page and other
 * files may use other `localStorage` identifiers.  We do not want to be
 * openers of a gate into someone else's piece of code, which may not consider
 * someone updating `localStorage` behind the scenes. */
KeepState.filterFields = function(storage) {
  var filtered = {};
  for (var key in storage) {
    KeepState.DEBUG('key:', key);
    if (KeepState.isField(key))
      filtered[key] = storage[key];
  }
  KeepState.DEBUG('Filtered:', filtered);
  return filtered;
};
/* the function that actually updates `localStorage` with new keys,
 * do not call it on objects that did not pass through the filter above */
KeepState.update = function(storage) {
  for (var key in storage)
    localStorage.setItem(key, storage[key]);
};
/* Helper function to update the board and the internal state from a new object
 * containing state.  The main use is to reload previously saved JSON data from
 * another interaction with the board. */
KeepState.reload = function(storage) {
  KeepState.clear();
  KeepState.update(storage);
  KeepState.draw();
};

/* `DragScroll` produces an element that can be scrolled by dragging, this
 * works best with elements with `overflow` set to `hidden`.  The micro-library
 * adds event listeners to the element `elem` and when activated the events
 * will scroll the element `toScroll`.  In most practical cases `elem` and
 * `toScroll` will be the same DOM element but it does not need to be.
 *
 * Most mobile browsers do not produce mouse events, instead we have the
 * following events:
 *   `mousedown` == `touchstart`
 *   `mousemove` == `touchmove`
 *   `mouseup`   == `touchend`
 * Unfortunately there is no equivalent for `mouseleave`, therefore on mobile
 * you can screw up things by not triggering `touchend`.  To work around this
 * `touchend` needs to be registered to `window` and stop all possible scrolls
 * when it happens.
 *
 * Even more unfortunately mobile browsers are not consistent in how they treat
 * the touch events.  The code commented out below works on `FirefoxOS` but
 * breaks `Chrome` on android.  And even more unfortunately i do not have the
 * resources to buy several devices to test a good solution for all of them.
 * Therefore, for the time being mobile browsers will need to use the arrows to
 * scroll the board and garrison.
 */
var DragScroll = {};
DragScroll.DEBUGON = false;
DragScroll.DEBUG   = function() {
  if (DragScroll.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['DragScroll:'].concat(args));
  }
};
// keep track of the mouse
DragScroll.mousedown = false;
DragScroll.mouseX    = 0;
DragScroll.mouseY    = 0;
/* One of the events registered in `DragScroll.register` is `mousedown`.  And
 * it has a `ev.preventDefault` call which disallows any events dependent on
 * `mousedown` (`click`, `dragstart`) from happening on on the children of a
 * registered element.  To allow children to receive these events `mousedown`
 * must never reach the registered element, for this purpose the following
 * callback needs to be added to `mousedown` event listeners in the children.
 * The same is valid for the `touchstart` event on mobile. */
DragScroll.mdownEv = function(ev) {
  // we need to stop propagation so that the drag scroll do not catch it
  FiFi.EVDEBUG('DragScroll: mousedown/touchstart at', ev.target);
  ev.stopPropagation();
};
/* Unfortunately webkit is stupid and can scroll `window` only by
 * `scrollBy` whilst to scroll a `div` we must set `scrollTop` and
 * `scrollLeft`.  Gecko can do both ways on everything. */
DragScroll.scroll = function(elem, scrollX, scrollY) {
  DragScroll.DEBUG(scrollX, scrollY, elem);
  if (window === elem) {
    elem.scrollBy(scrollX, scrollY);
  } else {
    elem.scrollLeft = elem.scrollLeft + scrollX;
    elem.scrollTop  = elem.scrollTop  + scrollY;
  }
};
// register the scrolling element to the scrolled element
DragScroll.register = function(elem, toScroll) {
  if (!elem) {
    console.log(elem, ': no such element');
    return;
  }
  if (!toScroll) toScroll = elem;
  // We need to close over `elem` and `toScroll`
  var scrollElem = function(screenX, screenY) {
    scrollX = DragScroll.mouseX - screenX;  // reverse scrolling for good
    scrollY = DragScroll.mouseY - screenY;  // click and feel
    DragScroll.scroll(toScroll, scrollX, scrollY);
    DragScroll.mouseX = screenX;
    DragScroll.mouseY = screenY;
  };
  var scrollStart = function(ev) {
    FiFi.EVDEBUG('DragScroll: mousedown/touchstart at', elem.id);
    DragScroll.mousedown = true;
    DragScroll.mouseX    = ev.screenX;
    DragScroll.mouseY    = ev.screenY;
    /* Prevent default removes the possibility to drag images,
     * this is because 'mousedown' happens before 'drag'.  The workaround
     * is to register a 'mousedown' listener with `stopPropagation` on
     * all children that are meant to be draggable. */
    ev.preventDefault();
  };
  var scrollMove = function(ev) {
    FiFi.EVDEBUG( 'DragScroll: mousemove/touchmove at'
                , elem.id, DragScroll.mousedown );
    if (DragScroll.mousedown) scrollElem(ev.screenX, ev.screenY);
  };
  var scrollEnd = function(ev) {
    FiFi.EVDEBUG('DragScroll: mouseleave/up/touchend at', elem.id);
    if (DragScroll.mousedown) scrollElem(ev.screenX, ev.screenY);
    DragScroll.mousedown = false;
    DragScroll.mouseX    = 0;
    DragScroll.mouseY    = 0;
  };
  elem.addEventListener('mousedown',  scrollStart);
  elem.addEventListener('mousemove',  scrollMove);
  elem.addEventListener('mouseup',    scrollEnd);
  elem.addEventListener('mouseleave', scrollEnd);
  //elem.addEventListener('touchstart', scrollStart);
  //elem.addEventListener('touchmove',  scrollMove);
  // mobile hack (breaks mobile zoom, mobile browsers are shit)
  //window.addEventListener('touchend', scrollEnd);
};
/* register a simple scrolling arrow instead, this is a workaround needed
 * because of incompatibilities in mobile browsers. */
DragScroll.registerArrow = function(elem, toScroll, stepX, stepY) {
  elem.addEventListener('click', function(ev) {
    FiFi.EVDEBUG('DragScroll: click arrow');
    ev.preventDefault();
    DragScroll.scroll(toScroll, stepX, stepY);
  });
};

/* `EnumFields` is just used to enumerate all fields on the board.  It goes
 * through all fields keeping a counter and calls `KeepState.mkFieldID` to give
 * it a consistent id.
 */
var EnumFields = {};
EnumFields.DEBUGON = false;
EnumFields.DEBUG   = function() {
  if (EnumFields.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['EnumFields:'].concat(args));
  }
};
// note that `size` is the number of fields in one row
EnumFields.enumfld = function(base, size, fieldClass) {
  var allFields = base.getElementsByClassName(fieldClass);
  for (var i = 0; i < allFields.length; i++) {
    var col = i % size;
    var row = (i - col) / size;
    var fieldID = KeepState.mkFieldID(row, col);
    EnumFields.DEBUG('Elem', i, 'id', fieldID);
    allFields[i].id = fieldID;
  }
};

/* `YarbField` is a very simple micro-library that flips board fields by
 * changing their `class` attribute.  It allows for flipping by right clicking
 * the field through event listeners.  The flipped field state is maintained by
 * calling `KeepState`.
 *
 * Off fields shall not be interacted with but on fields may need interactions
 * through other event listeners, therefore the `listeners` parameter in the
 * constructor.  On fields will be updated to have the listeners whilst off
 * fields will have them removed.
 */
var YarbField = function(debug, listeners) {
  this.DEBUGON   = debug;
  this.listeners = listeners;
};
YarbField.prototype.DEBUG = function() {
  if (this.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['YarbField:'].concat(args));
  }
};
/* Flips the field on the board and calls `KeepState` to update the storage.
 * The `forceOff` parameter is needed for the special case of drawing the board
 * for the first time.  Since at the beginning all board HTML field are `on`,
 * these are inconsistent with the data in `localStorage`.  We need a way to
 * ignore this inconsistency and force turning the field face to the `off`
 * state, albeit the state tells us that it is already off. */
YarbField.prototype.flipField = function(field, forceOff) {
  this.DEBUG('flip', field);
  if (KeepState.isOff(field.id) && !forceOff) {
    KeepState.addListeners(field, this.listeners);
    field.className = FiFi.fieldOnClass;
    KeepState.flipField(field, 'on');
  } else {
    if (!KeepState.isTaken(field.id)) {
      KeepState.delListeners(field, this.listeners);
      field.className = FiFi.fieldOffClass;
      KeepState.flipField(field, 'off');
    } else {
      console.log(field.id, ': field not empty');
    }
  }
};
/* register a field to be flippable,
 * listeners are updated accordingly when flipped. */
YarbField.prototype.register = function(field) {
  if (!field) {
    console.log(field, ': no such element');
    return;
  }
  KeepState.addListeners(field, this.listeners);
  var self = this;
  /* There is a potential bug here in which the event triggers on one field and
   * is executed on another.  `ev.currentTarget` is used as defensive coding
   * against it. */
  field.addEventListener('contextmenu', function(ev) {
    FiFi.EVDEBUG('YarbField: right click at', ev.currentTarget);
    self.flipField(ev.currentTarget, false);
    ev.preventDefault();
  });
};

/* `YarbFigure` is a micro-library with the purpose of moving figures out of
 * the garrison to the board and around the board.  The original implementation
 * used purely drag and drop events, unfortunately several mobile browsers do
 * not support this and a selection method with pure `click` events was added
 * later.
 *
 * Just as the events in `YarbField` are used on fields, the events in
 * `YarbFigure` are be used mostly on figures.  For example, although right
 * clicking a figure and right clicking a field has a similar effect (both
 * disappear) the state changes are very different and need to be processed by
 * different handlers.
 *
 * On the other hand, `YarbFigure.dropFigure`, `YarbFigure.allowDrop`  and
 * `YarbFigure.clickField` are event listeners that must be set on the elements
 * where the figure can be placed, i.e. fields.  Therefore these listener
 * functions must be passed to `YarbField.register` in the `listeners`
 * argument.
 *
 * `YarbFigure` also depends on listeners from `DragScroll`, therefore it
 * stores these listeners as part of the object.  All these event handlers are
 * implemented by static methods.
 */
var YarbFigure = function(debug, listeners) {
  this.DEBUGON   = debug;
  this.listeners = listeners;
  this.selected  = null;  // keeps track of the selected figure
};
YarbFigure.prototype.DEBUG = function() {
  if (this.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['YarbFigure:'].concat(args));
  }
};
/* Whether there is a selected figure.  Or, if the `figure` parameter is given,
 * whether the given parameter is the currently selected figure. */
YarbFigure.prototype.isSelected = function(figure) {
  if (figure) return figure === this.selected;
  else        return !!this.selected;
};
// consider the given figure as selected
YarbFigure.prototype.select = function(figure) {
  figure.className = FiFi.figSelectedClass;
  this.selected    = figure;
  this.DEBUG('select', figure);
};
// deselect, the given figure or whatever figure is selected
YarbFigure.prototype.deselect = function(figure) {
  if (figure && figure != this.selected) {
    console.log('cannot deselect unselected figure');
    return false;
  }
  if (!this.selected) return true;
  this.selected.className = FiFi.figDeselectedClass;
  this.DEBUG('deselect', this.selected);
  this.selected = null;
  return true;
};
/* Actually moves the figure to the field, note that it does *not* check
 * whether the field is already taken.  Figures coming from the garrison must
 * be cloned otherwise they would disappear from the garrison.  Figures already
 * on the board are simply appended, since they shall disappear from their
 * original location. 
 *
 * If the first argument is `null` consider the call as moving a selected
 * figure.  We know where the selected is therefore it is not a problem to find
 * it.  If we call `mvFig` to move a selected figure without having a selected
 * figure, ignore the call; in theory such a situation shall never happen. */
YarbFigure.prototype.mvFig = function(figure, destField) {
  if (!figure) figure = this.selected;
  if (!figure) {
    console.log('no figure selected');
    return;
  }
  var origField = null;
  if (!KeepState.figureOut(figure.id)) {
    /* we are dropping a new figure on the field,
     * find a new id for it and clone */
    this.DEBUG('we need to clone id', figure.id);
    var newID = KeepState.genID(figure.id);
    var clone = figure.cloneNode(true);
    this.DEBUG('old id', clone.id);
    clone.id = newID;
    this.DEBUG('new id', clone.id);
    KeepState.addListeners(clone, this.listeners);
    clone.addEventListener('dragstart',   YarbFigure.dragStartFig);
    clone.addEventListener('click'  ,     YarbFigure.clickFigure);
    clone.addEventListener('contextmenu', YarbFigure.rClickFigure);
    clone.className = FiFi.figDeselectedClass;
    figure = clone;
  } else {
    origField = figure.parentNode;
  }
  KeepState.mvFig(figure, origField, destField);
  destField.appendChild(figure);
};
// removes the figure, cleans up selection if needed
YarbFigure.prototype.rmFig = function(figure, field) {
  KeepState.rmFig(figure, field);
  if (!figure) console.log('cannot find figure at', field.id);
  else         field.removeChild(figure);
  if (figure == this.selected)
    this.selected = null;
};
// register that needs to be run on all figures in garrison
YarbFigure.prototype.register = function(figure) {
  if (!figure) {
    console.log(figure, ': no such element');
    return;
  }
  KeepState.addListeners(figure, this.listeners);
  figure.addEventListener('dragstart', YarbFigure.dragStartFig);
  figure.addEventListener('click',     YarbFigure.clickFigure);
};
// helper function for event listeners, checks for occupied fields
YarbFigure.isTaken = function(figureOrField) {
  if (   KeepState.isElemFigure(figureOrField)
      || (   KeepState.isElemField(figureOrField)
          && null != KeepState.figureOnField(figureOrField)
         )
     ) {
    /* There is an element here already, ignore.
     * Note that the target may be the figure itself which is holding
     * the place, and the event simply propagated to this handler. */
    return true;
  }
  return false;
};
/* triggers figure removal by right click, thanks to the fact that the field
 * below the figure also responds to events we need to stop the propagation */
YarbFigure.rClickFigure = function(ev) {
  FiFi.EVDEBUG('YarbFigure: right click at', ev.target);
  ev.preventDefault();
  ev.stopPropagation();
  FiFi.r.rmFig(ev.target, ev.target.parentNode);
};
// selects and deselects figures
YarbFigure.clickFigure = function(ev) {
  ev.preventDefault();
  ev.stopPropagation();
  FiFi.EVDEBUG('YarbFigure: click at', ev.target);
  if (FiFi.i.isSelected(ev.target)){
    FiFi.d.deselect(ev.target);
  } else {
    FiFi.d.deselect();
    FiFi.s.select(ev.target);
  }
};
/* handler that shall be applied to fields,
 * it moves the selected figure (if any) to the clicked field */
YarbFigure.clickField = function(ev) {
  ev.preventDefault();
  ev.stopPropagation();
  FiFi.EVDEBUG('YarbFigure: click at', ev.target);
  if (!FiFi.i.isSelected()) return;
  if (YarbFigure.isTaken(ev.target)) {
    console.log('field occupied');
    return;
  }
  FiFi.m.mvFig(null, ev.target);
  FiFi.d.deselect();
};
/* the start of the drag and drop operation, we pass the id of the figure
 * being dragged to the handler that will deal with the drop of the figure */
YarbFigure.dragStartFig = function(ev) {
    FiFi.EVDEBUG('YarbFigure: dragstart at', ev.target);
    ev.dataTransfer.setData('text', ev.target.id);
};
/* listener to be applied to fields
 * which ensures that we only move figures onto empty fields */
YarbFigure.dropFigure = function(ev) {
  FiFi.EVDEBUG('YarbFigure: drop at', ev.target);
  ev.preventDefault();
  if (YarbFigure.isTaken(ev.target)) {
    console.log('field occupied');
    return;
  }
  var data = ev.dataTransfer.getData('text');
  FiFi.m.mvFig(document.getElementById(data), ev.target);
};
/* very simple listener function to be applied to fields, since the default of
 * all elements is to disallow drops we need to prevent this default */
YarbFigure.allowDrop  = function(ev) {
  FiFi.EVDEBUG('YarbFigure: dragover at', ev.target);
  ev.preventDefault();
};

/* `MoveBoard` is a micro-library responsible for moving the entire board in
 * some direction.  It performs this by moving the content and state of all
 * fields into the opposite direction by the same amount.
 *
 * It shall not be possible to move the board if that move would discard at
 * least one figure, since we have no way to track the fact that we lost that
 * figure.  If the board is moved into a direction which would discard figures
 * `MoveBoard` aborts and calls `FiFi` to display the information about the
 * issue to the user.
 */
var MoveBoard = {};
MoveBoard.DEBUGON = false;
MoveBoard.DEBUG   = function() {
  if (MoveBoard.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['MoveBoard:'].concat(args));
  }
};
/* walks through all combinations of rows and columns given
 * and returns the first taken field it finds, otherwise return `false` */
MoveBoard.checkFields = function(rows, cols) {
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    for (var j = 0; j < cols.length; j++) {
      var c       = cols[j];
      var fieldID = KeepState.mkFieldID(r, c);
      MoveBoard.DEBUG('Check', fieldID);
      if (KeepState.isTaken(fieldID)) return fieldID;
    }
  }
  return false;
};
/* moves whatever is on `orig` field into the `dest` field,
 * including field face */
MoveBoard.moveField = function(orig, dest) {
  // if there is nothing to do, just return
  if ( KeepState.isEmpty(orig.id) && KeepState.isEmpty(dest.id) ) return;
  if (KeepState.isOff(dest.id))
    FiFi.f.flipField(dest, false);
  if (KeepState.isTaken(dest.id)) {
    MoveBoard.DEBUG('Clear', dest.id);
    while (dest.firstChild) dest.removeChild(dest.fistChild);
  }
  KeepState.clearField(dest);
  if (KeepState.isOff(orig.id))
    FiFi.f.flipField(dest, false);
  if (KeepState.isTaken(orig.id)) {
    var figure = KeepState.figureOnField(orig);
    FiFi.m.mvFig(figure, dest);
  }
  /* We do not clear the `orig` field face because we want to keep it flipped
   * the same way as it was.  The new line of fields that appear has the fields
   * flipped the same way as the line that was moved.  On the other hand, all
   * figures are properly moved, including internal state cleaning. */
};
/* Moves all fields in a row (`vertical` == false) or column
 * (`vertical` == true) to the `next` row or column.  `next` is an offset of
 * how many fields are to be transversed (it will normally be +1 or -1). */
MoveBoard.moveRowCol = function(i, next, size, vertical) {
  for (var j = 0; j < size; j++) {
    var origID = null;
    var destID = null;
    if (vertical) {
      origID = KeepState.mkFieldID(j,      i);
      destID = KeepState.mkFieldID(j, i+next);
    } else {
      origID = KeepState.mkFieldID(i,      j);
      destID = KeepState.mkFieldID(i+next, j);
    }
    MoveBoard.DEBUG('MOVE', origID, '->', destID);
    MoveBoard.moveField( document.getElementById(origID)
                       , document.getElementById(destID) );
  }
};
/* Creates an function that can move the board in a direction.  It will move
 * each row (`vertical` == false) or column (`vertical` == true) starting from
 * `first` by the offset of `next`.  The row or column `last` will be checked
 * for figures since it will not be moved anywhere.  The `size` of the board is
 * needed to know the number of fields in a row or in a column.  The returned
 * function can be used repeatedly, therefore it can be bound to an event
 * handler */
MoveBoard.mkArrow = function(dir, vertical, first, next, last, size) {
  return function(ev) {
    // range(3) -> [0,1,2]
    var range = function(x) {
      return Array.apply(null, Array(x)).map(function(_,i) {return i;});
    };
    if (ev) ev.preventDefault();  // this might be an event handler
    MoveBoard.DEBUG('MOVE board', dir);
    var lastEmpty = true;
    if (vertical) lastEmpty = MoveBoard.checkFields(range(size), [last]);
    else          lastEmpty = MoveBoard.checkFields([last], range(size));
    if (lastEmpty) {
      FiFi.e.rndMsg('Cannot move ' + dir + ', there is a figure ' +
                    'at the other side of the board.  Remove the ' +
                    'figure at ' + lastEmpty + ' (field:row:column) ' +
                    'to more the board ' + dir + '.');
      return;
    }
    /* We need to go backwards to not overwrite existing figures.  We first
     * move the before last row or column onto the last one, then the before
     * before last onto the before last, and so on.  Once we reach the first
     * row or column we move it (which cleans figures) and leave the new row or
     * column as a copy of the first. */
    for (var i = last - next; next > 0 ? i >= first : i <= first; i -= next) {
      MoveBoard.moveRowCol(i, next, size, vertical);
    }
  };
};

// TODO better description
// `Dice` could be objects, but as they only need to keep a single value (the
// number of sides) it is quicker to implement them as higher order functions.
var Dice = {};
Dice.DEBUGON = false;
Dice.DEBUG   = function() {
  if (Dice.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['Dice:'].concat(args));
  }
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
  var parsed_plus = '';
  var parsed_minus = '';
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
Dice.iptreg = function(input) {
  input.addEventListener('mousedown', DragScroll.mdownEv);
};

// TODO clean up this thing
var PageLinks = {};
PageLinks.DEBUGON = true;
PageLinks.DEBUG   = function() {
  if (PageLinks.DEBUGON) {
    var args = Array.prototype.slice.call(arguments);
    console.log.apply(console, ['PageLinks:'].concat(args));
  }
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
  var data = KeepState.stringify();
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
  KeepState.clear();
  YarbFigure.deselect();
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
    var filtered = KeepState.filterFields(storage);
    /*var keys = [];
    for (var key in storage) {
      PageLinks.DEBUG('Key:', key);
      if (key.match(/^field:\d+:\d+/))
        keys.push(key);
    }*/
    if (0 >= Object.keys(filtered).length) {
      PageLinks.hUpload();
      PageLinks.rndMsg('File does not contain meaningful data or is empty, ' +
                       'i will not update the board');
      return;
    }
    PageLinks.DEBUG('Clearing and redrawing');
    KeepState.reload(filtered);
    PageLinks.hUpload();
  });
  reader.readAsText(file);
};
PageLinks.save = function() {
  PageLinks.DEBUG('SAVE taking place');
  // not much to do here, the link was already created by `PageLinks.sSave`
  PageLinks.hSave();
};

window.addEventListener('load', function(ev) {
  /* the extra listeners are added every time
   * a field is flipped on, and removed when flipped off */
  var flipField = new YarbField(false, { 'drop'     : YarbFigure.dropFigure
                                       , 'dragover' : YarbFigure.allowDrop
                                       , 'click'    : YarbFigure.clickField
                                       });
  // listeners are for every draggable item inside a scrollable area
  var dragDropImg = new YarbFigure( false
                                  , { 'mousedown' : DragScroll.mdownEv } );
  FiFi.f = flipField;
  FiFi.m = dragDropImg;
  FiFi.r = dragDropImg;
  FiFi.i = dragDropImg;
  FiFi.s = dragDropImg;
  FiFi.d = dragDropImg;
  FiFi.e = PageLinks;

  var scrollStep = 180;
  DragScroll.register(document.getElementById('left-pane'));
  DragScroll.register(document.getElementById('footer'));
  DragScroll.register(document.getElementById('main-page'), window);
  DragScroll.registerArrow( document.getElementById('scroll-board-a-up')
                          , window,           0, -scrollStep );
  DragScroll.registerArrow( document.getElementById('scroll-board-a-left')
                          , window, -scrollStep,           0 );
  DragScroll.registerArrow( document.getElementById('scroll-board-a-right')
                          , window,  scrollStep,           0 );
  DragScroll.registerArrow( document.getElementById('scroll-board-a-down')
                          , window,           0,  scrollStep);
  DragScroll.registerArrow( document.getElementById('scroll-garrison-a-up')
                          , document.getElementById('left-pane')
                          , 0, -scrollStep);
  DragScroll.registerArrow( document.getElementById('scroll-garrison-a-down')
                          , document.getElementById('left-pane')
                          , 0,  scrollStep);

  EnumFields.enumfld(document.getElementById('board'), 16, 'colordiv');

  var colorFields = document.getElementsByClassName('colordiv');
  for (var i = 0; i < colorFields.length; i++) {
    flipField.register(colorFields[i]);
  }

  var unitImages = document.getElementsByClassName('unit-image')
  for (var i = 0; i < unitImages.length; i++) {
    dragDropImg.register(unitImages[i]);
  }

  var clArr = function(id, fun) {
    document.getElementById(id).addEventListener('click', fun);
  };
  // (dir, vertical, first, next, last, size)
  clArr('go-left-link',  MoveBoard.mkArrow('left',  true,   0,  1, 15, 16));
  clArr('go-right-link', MoveBoard.mkArrow('right', true,  15, -1,  0, 16));
  clArr('go-up-link',    MoveBoard.mkArrow('up',    false,  0,  1, 15, 16));
  clArr('go-down-link',  MoveBoard.mkArrow('down',  false, 15, -1,  0, 16));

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

  /* This keeps the state in localStorage,
   * the 'beforeunload' event is not needed anmore. */
  KeepState.draw();
  /*addEventListener('beforeunload', function(ev) {
    // this is not displayed anymore in most browsers
    var confirmation = 'wow!'
    ev.returnValue = confirmation;  // Gecko, Trident, Chrome 34+
    return confirmation;            // Gecko, WebKit, Chrome <34
  });*/
})

/* The `Test` object contains several unit tests for the micro-libraries above.
 * The object is never called during the normal execution of YARB, therefore
 * you can remove it altogether in production code.
 *
 * To run a test you need to call the text function explicitly from the
 * console.  Note that tests expect a clean board, moreover, several tests do
 * clean the board and will destroy any scene currently taking place on it.
 */
var Test = {};
Test.DEBUGON = true;
Test.DEBUG   = function() {
  if (Test.DEBUGON)
    console.log.apply(console, ['Test:'].concat(arguments));
};
Test.assert = function(name, equal, ret, fun) {
  var through = false;
  if (ret === fun) through = false;
  else             through = true;
  if (equal) through = !through;
  if (through) Test.DEBUG('Test', name, 'SUCCESS');
  else        console.log('Test', name, 'FAIL');
  return through;
};
Test.assertEx = function(name, pass, callback) {
  var through = false;
  try {
    callback();
    through = true;
  } catch(e) {
    through = false;
  }
  if (pass) through = !through;
  if (through) Test.DEBUG('Test', name, 'SUCCESS');
  else        console.log('Test', name, 'FAIL');
  return through;
};
Test.keepState = function(debug) {
  if (debug) KeepState.DEBUGON = true;
  Test.DEBUG('Tests.testKeepState');

  Test.assert('isField:1', true, false, KeepState.isField('bad-id'));
  Test.assert('isField:2', true, false, KeepState.isField('field:1'));
  Test.assert('isField:3', true, false, KeepState.isField('field:1:1:1'));
  Test.assert('isField:4', true, false, KeepState.isField('field:-1:1'));
  Test.assert('isField:5', true, false, KeepState.isField('field:c:d'));
  Test.assert('isField:6', true, true,  KeepState.isField('field:1:1'));

  localStorage.clear();
  localStorage.setItem('field:1:1', 'off');
  localStorage.setItem('field:2:2', FiFi.figureUnknown);
  Test.assert('isOff:1', true, true,  KeepState.isOff('field:1:1'));
  Test.assert('isOff:2', true, false, KeepState.isOff('field:2:2'));
  Test.assert('isOff:3', true, false, KeepState.isOff('field:3:3'));

  localStorage.clear();
  localStorage.setItem('field:1:1', 'off');
  localStorage.setItem('field:2:2', FiFi.figureUnknown);
  localStorage.setItem('field:2:2', 'bad-figure');
  Test.assert('isEmpty:1', true, false, KeepState.isEmpty('field:1:1'));

  localStorage.clear();
  Test.assertEx('exception', true, function() { throw Error('opsie')})
};

// TODO, this only works because javascript objects can be objects
// and callables at the same time.
if ('undefined' === typeof module) var module = {};
module.exports = function(win) {
  // addListener, etc.
};
module.exports.FiFi       = FiFi;
module.exports.KeepState  = KeepState;
module.exports.DragScroll = DragScroll;
module.exports.EnumFields = EnumFields;
module.exports.YarbField  = YarbField;
module.exports.YarbFigure = YarbFigure;
module.exports.MoveBoard  = MoveBoard;
module.exports.Dice       = Dice;
module.exports.PageLinks  = PageLinks;
module.exports.Test       = Test;

