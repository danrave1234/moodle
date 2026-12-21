<?php
// This file is part of Moodle - https://moodle.org/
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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace mod_workshop\output;

/**
 * Tests for the allocation page action bar.
 *
 * @package    mod_workshop
 * @category   test
 * @copyright  2026 Danrave Keh <danrave.keh@moodle.com>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
#[\PHPUnit\Framework\Attributes\CoversClass(actionbar::class)]
final class actionbar_test extends \advanced_testcase {
    /**
     * The page heading goes one level below the workshop name when the theme shows the name in the activity header.
     *
     * @param bool $notitle Whether the theme hides the activity name in the activity header.
     * @param string $expected The expected heading.
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('heading_level_provider')]
    public function test_heading_level(bool $notitle, string $expected): void {
        global $CFG, $PAGE;
        require_once($CFG->dirroot . '/mod/workshop/locallib.php');

        $this->resetAfterTest();
        $this->setAdminUser();

        $course = $this->getDataGenerator()->create_course();
        $record = $this->getDataGenerator()->create_module('workshop', ['course' => $course]);
        [$course, $cm] = get_course_and_cm_from_instance($record->id, 'workshop');
        $workshop = new \workshop($record, $cm, $course);

        $url = $workshop->allocation_url('manual');
        $PAGE->set_url($url);
        $PAGE->set_cm($cm, $course, $record);
        $PAGE->theme->activityheaderconfig = ['notitle' => $notitle];

        $html = $PAGE->get_renderer('mod_workshop')->render_allocation_menu(new actionbar($url, $workshop));

        $this->assertStringContainsString($expected, $html);
    }

    /**
     * Data provider for {@see test_heading_level()}.
     *
     * @return array
     */
    public static function heading_level_provider(): array {
        return [
            'Workshop name not shown' => [true, '<h2>Manual allocation</h2>'],
            'Workshop name shown' => [false, '<h3>Manual allocation</h3>'],
        ];
    }
}
