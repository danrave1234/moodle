@mod @mod_forum
Feature: The cut-off date notice matches what the user can do
  In order to know if I can still post to a forum
  As a user
  I need to see the cut-off date notice only when it applies to me

  Background:
    Given the following "users" exist:
      | username | firstname | lastname |
      | teacher1 | Teacher   | 1        |
      | student1 | Student   | 1        |
    And the following "courses" exist:
      | fullname | shortname |
      | Course 1 | C1        |
    And the following "course enrolments" exist:
      | user     | course | role           |
      | teacher1 | C1     | editingteacher |
      | student1 | C1     | student        |
    And the following "activities" exist:
      | activity | name         | course | idnumber | type    | duedate       | cutoffdate    |
      | forum    | Closed forum | C1     | forum1   | general | ##yesterday## | ##yesterday## |
    And the following "mod_forum > discussions" exist:
      | forum  | user     | name         | message         |
      | forum1 | teacher1 | Discussion 1 | Discussion text |

  Scenario: A student is told that they can no longer post after the cut-off date
    Given I am on the "Closed forum" "forum activity" page logged in as student1
    And I should see "The cut-off date for posting to this forum is reached so you can no longer post to it."
    And I should not see "Add discussion topic"
    When I follow "Discussion 1"
    Then I should see "The cut-off date for posting to this forum is reached so you can no longer post to it."
    And "Reply" "link" should not exist

  Scenario: A teacher who can override the cut-off date is not told that they can no longer post
    Given I am on the "Closed forum" "forum activity" page logged in as teacher1
    And I should not see "you can no longer post to it"
    And I should see "Add discussion topic"
    When I follow "Discussion 1"
    Then I should not see "you can no longer post to it"
    And I should see "The due date for posting to this forum was"
    And "Reply" "link" should exist
