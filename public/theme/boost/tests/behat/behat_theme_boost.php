<?php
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

// NOTE: no MOODLE_INTERNAL test here, this file may be required by behat before including /config.php.
require_once(__DIR__ . '/../../../../lib/behat/behat_base.php');

/**
 * Step definitions for the Boost theme.
 *
 * @package    theme_boost
 * @category   test
 * @copyright  2026 Jun Pataleta <jun@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class behat_theme_boost extends behat_base {
    /**
     * Create a tooltip whose hover handling is delegated to its parent.
     *
     * @Given a tooltip with a delegated hover trigger
     */
    public function create_delegated_tooltip(): void {
        $this->execute_script(<<<'JS'
            const container = document.createElement('div');
            container.style.cssText = 'position: fixed; top: 50%; left: 50%; z-index: 1000';
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Delegated tooltip trigger';
            container.append(button);
            document.body.prepend(container);
            new (require('theme_boost/index').Tooltip)(container, {
                selector: 'button',
                trigger: 'hover',
                title: 'Delegated tooltip',
                // The trigger is fixed, so its tooltip is too: scrolling the page then moves neither.
                popperConfig: {strategy: 'fixed'},
            });
        JS);
    }

    /**
     * Create a manual tooltip with an optional conflicting data attribute.
     *
     * @Given a manual tooltip configured in JavaScript with :attribute as its data trigger
     * @param string $attribute The data trigger, or "none" for no attribute.
     */
    public function create_manual_tooltip(string $attribute): void {
        $attribute = json_encode($attribute);
        $this->execute_script(<<<JS
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Manual tooltip trigger';
            button.style.cssText = 'position: fixed; top: 50%; left: 50%; z-index: 1000';
            if ($attribute !== 'none') {
                button.dataset.bsTrigger = $attribute;
            }
            document.body.prepend(button);
            new (require('theme_boost/index').Tooltip)(button, {
                trigger: 'manual',
                title: 'Manual tooltip',
                // The trigger is fixed, so its tooltip is too: scrolling the page then moves neither.
                popperConfig: {strategy: 'fixed'},
            });
        JS);
    }

    /**
     * Show or hide the manually configured tooltip.
     *
     * @Given I :action the manual tooltip using JavaScript
     * @param string $action The action to perform.
     */
    public function control_manual_tooltip(string $action): void {
        if (!in_array($action, ['show', 'hide'], true)) {
            throw new \InvalidArgumentException('Unsupported tooltip action');
        }
        $action = json_encode($action);
        $this->execute_script(<<<JS
            const button = [...document.querySelectorAll('button')]
                .find(element => element.textContent === 'Manual tooltip trigger');
            require('theme_boost/index').Tooltip.getInstance(button)[$action]();
        JS);
    }

    /**
     * Create a tooltip with the given trigger and hide delay, passed as options in JavaScript.
     *
     * @Given a tooltip configured in JavaScript with :trigger as its trigger and a hide delay of :delay ms
     * @param string $trigger The Bootstrap trigger option, for example "click hover".
     * @param string $delay The hide delay in milliseconds.
     */
    public function create_configured_tooltip(string $trigger, string $delay): void {
        $trigger = json_encode($trigger);
        $delay = (int) $delay;
        $this->execute_script(<<<JS
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Configured tooltip trigger';
            button.style.cssText = 'position: fixed; top: 50%; left: 50%; z-index: 1000';
            document.body.prepend(button);
            new (require('theme_boost/index').Tooltip)(button, {
                trigger: $trigger,
                delay: {show: 0, hide: $delay},
                title: 'Configured tooltip',
                // The trigger is fixed, so its tooltip is too: scrolling the page then moves neither.
                popperConfig: {strategy: 'fixed'},
            });
        JS);
    }

    /**
     * Create a named tooltip trigger with the given trigger and hide delay. Each one is placed below the previous one.
     *
     * @Given a tooltip trigger :name configured in JavaScript with :trigger as its trigger and a hide delay of :delay ms
     * @param string $name The text of the trigger. Its tooltip reads "<name> tooltip".
     * @param string $trigger The Bootstrap trigger option, for example "hover".
     * @param string $delay The hide delay in milliseconds.
     */
    public function create_named_tooltip(string $name, string $trigger, string $delay): void {
        $name = json_encode($name);
        $trigger = json_encode($trigger);
        $delay = (int) $delay;
        $this->execute_script(<<<JS
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = $name;
            button.dataset.behatTooltipTrigger = '';
            const count = document.querySelectorAll('[data-behat-tooltip-trigger]').length;
            button.style.cssText = `position: fixed; top: calc(30% + \${count * 80}px); left: 50%; z-index: 1000`;
            document.body.prepend(button);
            new (require('theme_boost/index').Tooltip)(button, {
                trigger: $trigger,
                delay: {show: 0, hide: $delay},
                title: $name + ' tooltip',
                // The trigger is fixed, so its tooltip is too: scrolling the page then moves neither.
                popperConfig: {strategy: 'fixed'},
            });
        JS);
    }

    /**
     * Hide the tooltip created with options in JavaScript, as code does on purpose.
     *
     * @Given I hide the configured tooltip using JavaScript
     */
    public function hide_configured_tooltip(): void {
        $this->execute_script(<<<'JS'
            const button = [...document.querySelectorAll('button')]
                .find(element => element.textContent === 'Configured tooltip trigger');
            require('theme_boost/index').Tooltip.getInstance(button).hide();
        JS);
    }

    /**
     * Move the pointer onto an element without scrolling the page first.
     *
     * The generic hover step scrolls the element into view first. The tooltip of a fixed trigger then moves until it is
     * placed again, so the pointer can miss it.
     *
     * @When I hover :element :selectortype without scrolling
     * @param string $element Element we look for
     * @param string $selectortype The type of what we look for
     */
    public function i_hover_without_scrolling(string $element, string $selectortype): void {
        $this->get_selected_node($selectortype, $element)->mouseOver();
    }

    /**
     * Hide a tooltip trigger created with the step above, as page code can.
     *
     * @When I hide the :name tooltip trigger using JavaScript
     * @param string $name The text of the trigger.
     */
    public function hide_named_tooltip_trigger(string $name): void {
        $name = json_encode($name);
        $this->execute_script(<<<JS
            [...document.querySelectorAll('[data-behat-tooltip-trigger]')]
                .find(element => element.textContent === $name).style.visibility = 'hidden';
        JS);
    }

    /**
     * Move a tooltip trigger created with the step above away from where it was, as page code can.
     *
     * @When I move the :name tooltip trigger away using JavaScript
     * @param string $name The text of the trigger.
     */
    public function move_named_tooltip_trigger(string $name): void {
        $name = json_encode($name);
        $this->execute_script(<<<JS
            [...document.querySelectorAll('[data-behat-tooltip-trigger]')]
                .find(element => element.textContent === $name).style.left = '10px';
        JS);
    }
}
