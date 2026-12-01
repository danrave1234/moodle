// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Template renderer for Moodle. Load and render Moodle templates with Mustache.
 *
 * @module     theme_boost/loader
 * @copyright  2015 Damyon Wiese <damyon@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @since      2.9
 */

import * as Aria from './aria';
import * as Bootstrap from './index';
import Pending from 'core/pending';
import {eventTypes} from 'core_filters/events';
import {DefaultAllowlist} from './bootstrap/util/sanitizer';
import setupBootstrapPendingChecks from './pending';
import EventHandler from './bootstrap/dom/event-handler';
import SelectorEngine from './bootstrap/dom/selector-engine';

/**
 * Rember the last visited tabs.
 */
const rememberTabs = () => {
    const tabTriggerList = document.querySelectorAll('a[data-bs-toggle="tab"]');
    [...tabTriggerList].map(tabTriggerEl => tabTriggerEl.addEventListener('shown.bs.tab', (e) => {
        var hash = e.target.getAttribute('href');
        if (history.replaceState) {
            history.replaceState(null, null, hash);
        } else {
            location.hash = hash;
        }
    }));
    const hash = window.location.hash;
    if (hash) {
        const tab = document.querySelector('[role="tablist"] [href="' + hash + '"]');
        if (tab) {
            tab.click();
        }
    }
};

/**
 * Enable all popovers
 *
 */
const enablePopovers = () => {
    const popoverTriggerList = document.querySelectorAll('[data-bs-toggle="popover"]');
    // ExcludeSelector lets a call site trim out elements (e.g. other open help popovers) that
    // Bootstrap's own SelectorEngine.focusableChildren() would otherwise include.
    const getTabbableElements = (container, excludeSelector) => {
        const elements = SelectorEngine.focusableChildren(container)
            .filter(element => element.tabIndex >= 0)
            .filter(element => !excludeSelector || !element.matches(excludeSelector));
        const tabbableRadios = new Set();
        elements.filter(element => element.matches('input[type="radio"][name]')).forEach(radio => {
            const group = elements.filter(element => element.matches('input[type="radio"]')
                && element.name === radio.name && element.form === radio.form);
            tabbableRadios.add(group.find(element => element.checked) ?? group[0]);
        });
        return elements.filter(element => !element.matches('input[type="radio"][name]') || tabbableRadios.has(element))
            .sort((elementA, elementB) => {
                if (elementA.tabIndex === elementB.tabIndex) {
                    return 0;
                }
                if (elementA.tabIndex === 0) {
                    return 1;
                }
                if (elementB.tabIndex === 0) {
                    return -1;
                }
                return elementA.tabIndex - elementB.tabIndex;
            });
    };
    const popoverConfig = {
        container: 'body',
        trigger: 'focus',
        allowList: Object.assign(DefaultAllowlist, {table: [], thead: [], tbody: [], tr: [], th: [], td: []}),
    };
    // Maps a help popover's tip element back to its trigger. Looking this up via the trigger's
    // aria-describedby attribute isn't reliable since that attribute is repointed to the tip's
    // content element (see the 'inserted.bs.popover' listener below).
    const helpPopoverTriggers = new WeakMap();
    // Resolves an event target to the popover trigger it belongs to, either because the target is
    // (inside) the trigger itself, or because it is inside the tip of an open help popover.
    const getPopoverTriggers = target => {
        const helpPopover = target.closest('.help-popover');
        return {
            popoverTrigger: target.closest('[data-bs-toggle="popover"]'),
            helpPopover,
            helpPopoverTrigger: helpPopover ? helpPopoverTriggers.get(helpPopover) : null,
        };
    };
    const initialisePopover = popoverTriggerEl => {
        const isHelpPopover = popoverTriggerEl.classList.contains('help-icon');
        const config = isHelpPopover
            ? {
                ...popoverConfig,
                trigger: 'manual',
                template: Bootstrap.Popover.Default.template.replace('role="tooltip"', 'role="dialog"'),
            }
            : popoverConfig;
        const popover = new Bootstrap.Popover(popoverTriggerEl, config);
        if (isHelpPopover) {
            popoverTriggerEl.setAttribute('aria-haspopup', 'dialog');
        }
        return popover;
    };
    [...popoverTriggerList].map(initialisePopover);

    // Enable dynamically created popovers inside modals.
    document.addEventListener('core/modal:bodyRendered', (e) => {
        const modal = e.target;
        const popoverTriggerList = modal.querySelectorAll('[data-bs-toggle="popover"]');
        [...popoverTriggerList].map(initialisePopover);
    });

    // Escape is handled in the capture phase so that it reaches the popover before any ancestor
    // of the trigger. core/modal binds its own Escape handling to the modal root, which is an
    // ancestor of a help icon rendered inside a modal, so a bubbling listener here would only
    // run after the modal had already hidden or destroyed itself. Propagation is stopped only
    // when a popover is genuinely open, so Escape still closes the modal when a trigger merely
    // has focus.
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') {
            return;
        }
        const {popoverTrigger, helpPopoverTrigger} = getPopoverTriggers(e.target);
        // A trigger without an instance has never shown its popover, so there is nothing to hide.
        const popover = popoverTrigger ? Bootstrap.Popover.getInstance(popoverTrigger) : null;
        if (popover?._isShown()) {
            e.stopPropagation();
            popover.hide();
        }
        if (helpPopoverTrigger) {
            // Focus being inside the tip is proof enough that the popover is open.
            e.stopPropagation();
            // Focus the trigger before hiding so the focusin handler's "already shown" guard
            // is still true, otherwise it re-shows a new tip that the pending hide() then
            // destroys once its (animated, therefore deferred) cleanup callback runs.
            helpPopoverTrigger.focus();
            Bootstrap.Popover.getOrCreateInstance(helpPopoverTrigger).hide();
        }
    }, true);

    document.addEventListener('keydown', e => {
        const {popoverTrigger, helpPopover, helpPopoverTrigger} = getPopoverTriggers(e.target);
        if (e.key === 'Enter' && popoverTrigger) {
            const popover = Bootstrap.Popover.getOrCreateInstance(popoverTrigger);
            if (!popover._isShown()) {
                popover.show();
            }
        }
        if (e.key === 'Tab' && !e.shiftKey && popoverTrigger?.classList.contains('help-icon')) {
            const popover = Bootstrap.Popover.getOrCreateInstance(popoverTrigger);
            if (popover._isShown() && popover.tip) {
                const firstFocusableElement = getTabbableElements(popover.tip)[0];
                if (firstFocusableElement) {
                    e.preventDefault();
                    firstFocusableElement.focus();
                }
            }
        }
        if (e.key === 'Tab' && helpPopoverTrigger) {
            const popoverFocusableElements = getTabbableElements(helpPopover);
            const focusedElementIndex = popoverFocusableElements.indexOf(e.target);
            if (e.shiftKey && focusedElementIndex === 0) {
                e.preventDefault();
                helpPopoverTrigger.focus();
                return;
            }
            if (e.shiftKey || focusedElementIndex !== popoverFocusableElements.length - 1) {
                return;
            }
            const focusableElements = getTabbableElements(document.body, '.help-popover, .help-popover *');
            const triggerIndex = focusableElements.indexOf(helpPopoverTrigger);
            const nextFocusableElement = triggerIndex === -1 ? null : focusableElements[triggerIndex + 1];
            if (nextFocusableElement) {
                e.preventDefault();
                nextFocusableElement.focus();
            }
        }
    });
    document.addEventListener('click', e => {
        const popoverTrigger = e.target.closest('[data-bs-toggle="popover"]');
        document.querySelectorAll('.help-icon[aria-describedby]').forEach(trigger => {
            const triggerPopover = Bootstrap.Popover.getOrCreateInstance(trigger);
            if (trigger !== popoverTrigger && !triggerPopover.tip?.contains(e.target)) {
                triggerPopover.hide();
            }
        });
        if (!popoverTrigger) {
            return;
        }
        const popover = Bootstrap.Popover.getOrCreateInstance(popoverTrigger);
        if (!popover._isShown()) {
            popover.show();
        }
    });
    document.addEventListener('focusin', e => {
        const popoverTrigger = e.target.closest('.help-icon[data-bs-toggle="popover"]');
        if (popoverTrigger) {
            const popover = Bootstrap.Popover.getOrCreateInstance(popoverTrigger);
            if (!popover._isShown()) {
                popover.show();
            }
        }
    });
    document.addEventListener('focusout', e => {
        const popoverTrigger = e.target.closest('.help-icon[data-bs-toggle="popover"]');
        const helpPopover = e.target.closest('.help-popover');
        const trigger = popoverTrigger ?? (helpPopover ? helpPopoverTriggers.get(helpPopover) : null);
        if (!trigger) {
            return;
        }
        const popover = Bootstrap.Popover.getOrCreateInstance(trigger);
        const popoverElement = helpPopover ?? popover.tip;
        if (!trigger.contains(e.relatedTarget) && !popoverElement?.contains(e.relatedTarget)) {
            popover.hide();
        }
    });
    document.addEventListener('inserted.bs.popover', e => {
        if (e.target.classList.contains('help-icon')) {
            const tip = Bootstrap.Popover.getOrCreateInstance(e.target).tip;
            helpPopoverTriggers.set(tip, e.target);
            tip.setAttribute('aria-label', e.target.getAttribute('aria-label'));
            // The trigger's aria-describedby points at the tip above. Per the accessible name/
            // description computation, a referenced element's own aria-label takes precedence
            // over its content, so pointing aria-describedby at the tip itself (which now has an
            // aria-label) would make the description collapse to "Help" instead of the actual
            // help text. Point it at the content element instead, which has no aria-label of
            // its own.
            const content = tip.querySelector('.popover-body');
            if (content) {
                content.id = content.id || `${tip.id}-content`;
                e.target.setAttribute('aria-describedby', content.id);
            }
        }
    });
};

/**
 * Enable tooltips
 *
 * @param {Element} rootElement
 */
const enableTooltips = (rootElement = document) => {
    const tooltipTriggerList = rootElement.querySelectorAll('[data-bs-toggle="tooltip"]');
    tooltipTriggerList.forEach(tooltipTriggerEl => new Bootstrap.Tooltip(tooltipTriggerEl));
};

/**
 * Make every Bootstrap tooltip on the page hoverable and dismissible (WCAG 2.2 SC 1.4.13 Content on Hover or Focus).
 *
 * Bootstrap hides a tooltip as soon as the pointer leaves its trigger, so the pointer cannot be moved onto the tooltip.
 * When the pointer leaves a trigger towards its tooltip, the mouseout event is held back from Bootstrap, so Bootstrap
 * still treats the trigger as hovered. The event is passed on once the pointer moves anywhere else, or the trigger is
 * hidden, and Bootstrap then hides the tooltip as usual (keeping it while the trigger has focus, and after any hide
 * delay). Hiding a tooltip from code is not affected. A tooltip whose trigger is hidden is hidden too, and a trigger
 * that moves away from a pointer that stays still gets the mouseout event that browsers do not always send. Escape
 * hides every shown tooltip without moving the focus.
 *
 * This applies to all tooltips, wherever they are created.
 */
const enableHoverableTooltips = () => {
    // The tooltip element of each trigger whose tooltip is in the page.
    const shownTooltips = new Map();
    // The mouseout event held back while the pointer is on a tooltip: {trigger, tooltip, event}.
    let held = null;
    // The animation frame request of the check below, while any tooltip is shown.
    let frame = null;
    // The mouseout events passed on by this code, which must reach Bootstrap.
    const passedOn = new WeakSet();
    // The last known pointer position, or null if unknown.
    let pointer = null;
    // Whether the pointer moved since the last check, and the triggers that were under it then.
    let pointerMoved = false;
    const underPointer = new Set();

    const isInside = (rect, x, y) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

    const isShown = element => element.isConnected && (element.checkVisibility
        ? element.checkVisibility({checkVisibilityCSS: true, visibilityProperty: true})
        : element.getClientRects().length > 0);

    /**
     * Whether a point is on the tooltip, or on the strip that joins the tooltip to its trigger.
     *
     * The strip is only as wide as the part where the trigger and the tooltip face each other, so it does not reach a
     * neighbouring trigger. It also covers the trigger's own box, including the corners outside a rounded border.
     *
     * @param {HTMLElement} trigger
     * @param {HTMLElement} tooltip
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    const isOnTooltipPath = (trigger, tooltip, x, y) => {
        const triggerRect = trigger.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        if (isInside(tooltipRect, x, y)) {
            return true;
        }
        const sideBySide = tooltipRect.right <= triggerRect.left || tooltipRect.left >= triggerRect.right;
        const strip = sideBySide ? {
            left: Math.min(triggerRect.left, tooltipRect.left),
            right: Math.max(triggerRect.right, tooltipRect.right),
            top: Math.max(triggerRect.top, tooltipRect.top),
            bottom: Math.min(triggerRect.bottom, tooltipRect.bottom),
        } : {
            left: Math.max(triggerRect.left, tooltipRect.left),
            right: Math.min(triggerRect.right, tooltipRect.right),
            top: Math.min(triggerRect.top, tooltipRect.top),
            bottom: Math.max(triggerRect.bottom, tooltipRect.bottom),
        };
        return isInside(strip, x, y);
    };

    /**
     * Stop holding the mouseout event back.
     *
     * @param {boolean} passOn Whether to pass the event on; false when the pointer is back on the trigger.
     */
    const release = (passOn = true) => {
        if (!held) {
            return;
        }
        const {trigger, event} = held;
        held = null;
        if (!passOn) {
            return;
        }
        const relatedTarget = pointer ? document.elementFromPoint(pointer.x, pointer.y) : null;
        const mouseout = new MouseEvent('mouseout', {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX: pointer?.x ?? event.clientX,
            clientY: pointer?.y ?? event.clientY,
            relatedTarget,
        });
        passedOn.add(mouseout);
        (event.target.isConnected ? event.target : trigger).dispatchEvent(mouseout);
    };

    /**
     * Check the held tooltip against the pointer position, after the pointer, the page or the trigger has changed.
     *
     * @param {Element|null} target The element under the pointer, if known.
     */
    const checkHeld = (target = null) => {
        if (!held) {
            return;
        }
        if (target && held.trigger.contains(target)) {
            // Back on the trigger, which Bootstrap still treats as hovered.
            release(false);
        } else if (!isShown(held.trigger) || !held.tooltip.isConnected) {
            release();
        } else if (!held.tooltip.matches(':hover')
                && (!pointer || !isOnTooltipPath(held.trigger, held.tooltip, pointer.x, pointer.y))) {
            release();
        }
    };

    /**
     * Check the shown tooltips on every frame while there are any: a trigger or the page can move, or a trigger can be
     * hidden, while the pointer stays still.
     */
    const watchTooltips = () => {
        frame = null;
        checkHeld();
        shownTooltips.forEach((tooltip, trigger) => {
            const instance = Bootstrap.Tooltip.getInstance(trigger);
            if (!instance || !tooltip.isConnected) {
                // Disposed or removed without the hidden event.
                shownTooltips.delete(trigger);
                underPointer.delete(trigger);
            } else if (!isShown(trigger)) {
                instance.hide();
            } else if (trigger !== held?.trigger && pointer) {
                const under = isInside(trigger.getBoundingClientRect(), pointer.x, pointer.y);
                if (!under && !pointerMoved && underPointer.has(trigger)) {
                    // The trigger moved away from the pointer.
                    trigger.dispatchEvent(new MouseEvent('mouseout', {
                        bubbles: true,
                        cancelable: true,
                        view: window,
                        clientX: pointer.x,
                        clientY: pointer.y,
                        relatedTarget: document.elementFromPoint(pointer.x, pointer.y),
                    }));
                }
                if (under) {
                    underPointer.add(trigger);
                } else {
                    underPointer.delete(trigger);
                }
            }
        });
        pointerMoved = false;
        if (shownTooltips.size) {
            frame = requestAnimationFrame(watchTooltips);
        }
    };

    // Capture phase: some callers remove aria-describedby from the trigger once the tooltip is inserted.
    document.addEventListener('inserted.bs.tooltip', e => {
        const tooltip = document.getElementById(e.target.getAttribute('aria-describedby'));
        if (tooltip) {
            shownTooltips.set(e.target, tooltip);
            if (!frame) {
                frame = requestAnimationFrame(watchTooltips);
            }
        }
    }, true);

    document.addEventListener('hidden.bs.tooltip', e => {
        shownTooltips.delete(e.target);
        underPointer.delete(e.target);
        if (held?.trigger === e.target) {
            release();
        }
    });

    // Capture phase, so that the event can be held back before it reaches Bootstrap's listeners.
    document.addEventListener('mouseout', e => {
        if (passedOn.has(e)) {
            return;
        }
        pointer = e.relatedTarget ? {x: e.clientX, y: e.clientY} : null;
        if (held) {
            checkHeld(e.relatedTarget);
            return;
        }
        if (!e.relatedTarget) {
            // The pointer left the window.
            return;
        }
        for (const [trigger, tooltip] of shownTooltips) {
            if (!trigger.contains(e.target) || trigger.contains(e.relatedTarget)) {
                continue;
            }
            if (isShown(trigger) && isOnTooltipPath(trigger, tooltip, e.clientX, e.clientY)) {
                e.stopPropagation();
                held = {trigger, tooltip, event: e};
            }
            return;
        }
    }, true);

    document.addEventListener('mousemove', e => {
        pointer = {x: e.clientX, y: e.clientY};
        pointerMoved = true;
        checkHeld(e.target);
    }, {passive: true});

    // The pointer position is not updated while dragging.
    document.addEventListener('dragstart', () => release());

    // Capture phase: menus and dialogs may stop Escape from reaching the document.
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            [...shownTooltips.keys()].forEach(trigger => Bootstrap.Tooltip.getInstance(trigger)?.hide());
        }
    }, true);
};

/**
 * Enable tooltips for dynamic content updates
 */
const enableTooltipsOnContentUpdated = () => {
    document.addEventListener(eventTypes.filterContentUpdated, e => {
        e.detail.nodes.forEach(node => {
            if (node instanceof HTMLElement) {
                enableTooltips(node);
            }
        });
    });
};

/**
 * Realocate Bootstrap events to the body element.
 *
 * Bootstrap 5 has a unique event handling mechanism that attaches all event handlers at the document level
 * during the capture phase, rather than the usual bubbling phase. As a result, original Bootstrap events
 * cannot be stopped or prevented, since the document is the first node executed in the capture phase.
 * For certain advanced UI elements, such as form autocomplete, it is important to capture key-down events before
 * Bootstrap's handlers to prevent unintended closures of elements. Therefore, we need to change the Bootstrap handler
 * so that it operates one level lower, specifically at the body level.
 */
const realocateBootstrapEvents = () => {
    EventHandler.off(document, 'keydown.bs.dropdown.data-api', '.dropdown-menu', Bootstrap.Dropdown.dataApiKeydownHandler);
    EventHandler.on(document.body, 'keydown.bs.dropdown.data-api', '.dropdown-menu', Bootstrap.Dropdown.dataApiKeydownHandler);
};

const pendingPromise = new Pending('theme_boost/loader:init');

// Add pending promise event listeners to relevant Bootstrap custom events.
setupBootstrapPendingChecks();

// Setup Aria helpers for Bootstrap features.
Aria.init();

// Remember the last visited tabs.
rememberTabs();

// Enable all popovers.
enablePopovers();

// Enable all tooltips.
enableHoverableTooltips();
enableTooltips();
enableTooltipsOnContentUpdated();

// Realocate Bootstrap events to the body element.
realocateBootstrapEvents();

pendingPromise.resolve();

export {
    Bootstrap,
};
