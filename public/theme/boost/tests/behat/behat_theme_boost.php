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

use Behat\Mink\Exception\ExpectationException;

/**
 * Boost theme related step definitions.
 *
 * @package    theme_boost
 * @category   test
 * @copyright  2026 A K M Safat Shahin <safatshahin@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class behat_theme_boost extends behat_base {
    /**
     * Check that widening the course index spends the extra width on the content column only.
     *
     * Measures the drawer and content column edges at the smallest and largest
     * course index widths, with transitions suppressed, and asserts that the
     * drawer's outer edge and the content column's right edge do not move
     * while the shared boundary between them does. This pins the resize
     * geometry contract: the drawer must not stretch into the left gutter and
     * the blocks drawer side of the page must be unaffected.
     *
     * @Then /^widening the course index should only take space from the content column$/
     */
    public function widening_the_course_index_should_only_take_space_from_the_content_column(): void {
        $min = \theme_boost\courseindex_resizer::MIN_WIDTH;
        $max = \theme_boost\courseindex_resizer::MAX_WIDTH;
        $script = <<<JS
            return (() => {
                const drawer = document.getElementById('theme_boost-drawers-courseindex');
                const main = document.querySelector('.main-inner');
                const edges = () => ({
                    drawerleft: drawer.getBoundingClientRect().left,
                    drawerright: drawer.getBoundingClientRect().right,
                    mainleft: main.getBoundingClientRect().left,
                    mainright: main.getBoundingClientRect().right,
                });
                const previous = document.body.style.getPropertyValue('--drawer-index-width');
                // The drawer-resizing class suppresses the width transitions,
                // so the reads below see the final layout synchronously.
                document.body.classList.add('drawer-resizing');
                document.body.style.setProperty('--drawer-index-width', '{$min}px');
                const small = edges();
                document.body.style.setProperty('--drawer-index-width', '{$max}px');
                const large = edges();
                if (previous) {
                    document.body.style.setProperty('--drawer-index-width', previous);
                } else {
                    document.body.style.removeProperty('--drawer-index-width');
                }
                document.body.classList.remove('drawer-resizing');
                return JSON.stringify({small, large});
            })();
JS;
        $result = json_decode($this->evaluate_script($script), true);
        if (!$result) {
            throw new ExpectationException('Could not measure the course index geometry.', $this->getSession());
        }

        $small = $result['small'];
        $large = $result['large'];
        // The difference between the largest and smallest allowed widths.
        $extra = $max - $min;

        if (abs($small['drawerleft'] - $large['drawerleft']) >= 1) {
            throw new ExpectationException(
                "The course index drawer outer edge moved when resized: {$small['drawerleft']} to {$large['drawerleft']}.",
                $this->getSession()
            );
        }
        if (abs($small['mainright'] - $large['mainright']) >= 1) {
            throw new ExpectationException(
                "The content column right edge moved when the course index was resized: " .
                    "{$small['mainright']} to {$large['mainright']}.",
                $this->getSession()
            );
        }
        if (abs(($large['drawerright'] - $small['drawerright']) - $extra) >= 1) {
            throw new ExpectationException(
                "The course index drawer inner edge did not grow by the full extra width: " .
                    "{$small['drawerright']} to {$large['drawerright']}.",
                $this->getSession()
            );
        }
        if (abs(($large['mainleft'] - $small['mainleft']) - $extra) >= 1) {
            throw new ExpectationException(
                "The content column did not give way by the full extra width: " .
                    "{$small['mainleft']} to {$large['mainleft']}.",
                $this->getSession()
            );
        }
    }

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
            new (require('bootstrap').Tooltip)(container, {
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
            new (require('bootstrap').Tooltip)(button, {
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
            require('bootstrap').Tooltip.getInstance(button)[$action]();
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
            new (require('bootstrap').Tooltip)(button, {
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
            new (require('bootstrap').Tooltip)(button, {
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
            require('bootstrap').Tooltip.getInstance(button).hide();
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
