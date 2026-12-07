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
 * Javascript popover for the `core_calendar` subsystem.
 *
 * @module core_calendar/popover
 * @copyright 2021 Huong Nguyen <huongnv13@gmail.com>
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @since 4.0
 */

import Popover from 'theme_boost/bootstrap/popover';
import Pending from 'core/pending';
import * as CalendarSelectors from 'core_calendar/selectors';

/**
 * How long to wait, in milliseconds, before hiding the popover when the pointer leaves the day link or the popover.
 *
 * This gives the pointer time to cross the gap between them, so that the popover can be hovered
 * (WCAG 2.2 SC 1.4.13 Content on Hover or Focus).
 *
 * @type {number}
 */
const HIDE_DELAY = 300;

/**
 * Hides waiting for their delay, by day link.
 *
 * @type {Map<Element, {timer: number, pending: Pending}>}
 */
const delayedHides = new Map();

/**
 * Pointer listeners added to the popover elements, by day link.
 *
 * @type {Map<Element, {element: Element, enter: Function, leave: Function}>}
 */
const popoverElementListeners = new Map();

/**
 * Get the popover element shown for a day link.
 *
 * @param {Element} target The day link.
 * @returns {Element|null}
 */
const getPopoverElement = (target) => {
    const id = target.getAttribute('aria-describedby');
    return id ? document.getElementById(id) : null;
};

/**
 * Cancel a delayed hide of the popover of a day link.
 *
 * @param {Element} target The day link.
 */
const cancelDelayedHide = (target) => {
    const delayedHide = delayedHides.get(target);
    if (delayedHide) {
        clearTimeout(delayedHide.timer);
        delayedHides.delete(target);
        delayedHide.pending.resolve();
    }
};

/**
 * Remove the pointer listeners from the popover element of a day link.
 *
 * @param {Element} target The day link.
 */
const removePopoverElementListeners = (target) => {
    const listeners = popoverElementListeners.get(target);
    if (listeners) {
        listeners.element.removeEventListener('mouseenter', listeners.enter);
        listeners.element.removeEventListener('mouseleave', listeners.leave);
        popoverElementListeners.delete(target);
    }
};

/**
 * Keep the popover open while the pointer is over it, and hide it when the pointer leaves it.
 *
 * @param {Element} target The day link.
 */
const addPopoverElementListeners = (target) => {
    const element = getPopoverElement(target);
    const listeners = popoverElementListeners.get(target);
    if (!element || (listeners && listeners.element === element)) {
        return;
    }
    removePopoverElementListeners(target);

    const enter = () => cancelDelayedHide(target);
    const leave = (e) => {
        if (!target.contains(e.relatedTarget)) {
            hidePopoverAfterDelay(target);
        }
    };
    element.addEventListener('mouseenter', enter);
    element.addEventListener('mouseleave', leave);
    popoverElementListeners.set(target, {element, enter, leave});
};

/**
 * Remove popover event listeners.
 *
 * @param {Element} target
 */
const removePopoverListeners = (target) => {
    cancelDelayedHide(target);
    removePopoverElementListeners(target);
    target.removeEventListener('mouseleave', handleMouseLeave);
    target.removeEventListener('focusout', hidePopover);
    target.removeEventListener('click', hidePopover);
    document.removeEventListener('keydown', handleEscapeKey);
};

/**
 * Hide the popover of a day link at once.
 *
 * @param {Element} target The day link.
 */
const hidePopoverNow = (target) => {
    Popover.getOrCreateInstance(target).hide();
    removePopoverListeners(target);
};

/**
 * Hide the popover of a day link after a delay, unless the pointer is then over the day link or the popover,
 * or the day link has focus.
 *
 * @param {Element} target The day link.
 */
const hidePopoverAfterDelay = (target) => {
    cancelDelayedHide(target);
    const pending = new Pending('core_calendar/popover:hide');
    const timer = setTimeout(() => {
        delayedHides.delete(target);
        const popoverElement = getPopoverElement(target);
        const isHovered = target.matches(':hover') || (popoverElement && popoverElement.matches(':hover'));
        if (!isHovered && !target.contains(document.activeElement)) {
            hidePopoverNow(target);
        }
        pending.resolve();
    }, HIDE_DELAY);
    delayedHides.set(target, {timer, pending});
};

/**
 * Handle the pointer leaving a day link.
 *
 * @param {MouseEvent} e
 */
const handleMouseLeave = (e) => {
    const popoverElement = getPopoverElement(e.target);
    if (popoverElement && popoverElement.contains(e.relatedTarget)) {
        // The pointer moved straight onto the popover.
        return;
    }
    hidePopoverAfterDelay(e.target);
};

/**
 * Handle the escape key to dismiss the popover.
 *
 * @param {KeyboardEvent} e
 */
const handleEscapeKey = (e) => {
    if (e.key === 'Escape') {
        const activePopover = document.querySelector('.popover.show');
        if (activePopover) {
            const target = document.querySelector('[aria-describedby="' + activePopover.id + '"]');
            if (target && target.closest(CalendarSelectors.elements.dateContainer)) {
                Popover.getOrCreateInstance(target).hide();
                removePopoverListeners(target);
            }
        }
    }
};

/**
 * Check if we are allowing to enable the popover or not.
 * @param {Element} dateContainer
 * @returns {boolean}
 */
const isPopoverAvailable = (dateContainer) => {
    return window.getComputedStyle(dateContainer.querySelector(CalendarSelectors.elements.dateContent)).display === 'none';
};

const isPopoverConfigured = new Map();
const showPopover = target => {
    const dateContainer = target.closest(CalendarSelectors.elements.dateContainer);
    if (!isPopoverConfigured.has(dateContainer)) {
        const config = {
            trigger: 'manual',
            placement: 'top',
            html: true,
            title: dateContainer.dataset.title,
            content: () => {
                const source = dateContainer.querySelector(CalendarSelectors.elements.dateContent);
                return source ? source.querySelector('.hidden').innerHTML : '';
            },
            'animation': false,
        };
        new Popover(target, config);

        isPopoverConfigured.set(dateContainer, true);
    }

    if (isPopoverAvailable(dateContainer)) {
        // Show one popover at a time.
        popoverElementListeners.forEach((listeners, otherTarget) => {
            if (otherTarget !== target) {
                hidePopoverNow(otherTarget);
            }
        });
        cancelDelayedHide(target);

        if (!getPopoverElement(target)) {
            // Showing a popover that is already shown makes Bootstrap hide it.
            Popover.getInstance(target).show();
        }
        addPopoverElementListeners(target);
        target.addEventListener('mouseleave', handleMouseLeave);
        target.addEventListener('focusout', hidePopover);
        // Set up the hide function to the click event type.
        target.addEventListener('click', hidePopover);
        document.addEventListener('keydown', handleEscapeKey);
    }
};

const hidePopover = e => {
    const target = e.target;
    const dateContainer = e.target.closest(CalendarSelectors.elements.dateContainer);
    if (!dateContainer) {
        return;
    }
    if (isPopoverConfigured.has(dateContainer)) {
        const isTargetActive = target.contains(document.activeElement);
        const popoverElement = getPopoverElement(target);
        const isTargetHover = target.matches(':hover') || (popoverElement && popoverElement.matches(':hover'));

        if (e.type === 'focusout' && isTargetHover) {
            // The pointer keeps the popover open. Keep the listeners, so that it still hides when the pointer leaves.
            return;
        }

        // Checks if a target element is clicked or pressed.
        const isTargetClicked = document.activeElement.contains(target);

        let removeListener = true;
        if (!isTargetActive && !isTargetHover) {
            Popover.getOrCreateInstance(target).hide();
        } else if (isTargetClicked) {
            Popover.getOrCreateInstance(document.activeElement).hide();
        } else {
            removeListener = false;
        }

        if (removeListener) {
            removePopoverListeners(target);
        }
    }
};

/**
 * Register events for date container.
 */
const registerEventListeners = () => {
    const showPopoverHandler = (e) => {
        const dayLink = e.target.closest(CalendarSelectors.links.dayLink);
        if (!dayLink) {
            return;
        }

        e.preventDefault();
        showPopover(dayLink);
    };

    document.addEventListener('mouseover', showPopoverHandler);
    document.addEventListener('focusin', showPopoverHandler);
};

let listenersRegistered = false;
if (!listenersRegistered) {
    registerEventListeners();
    listenersRegistered = true;
}
