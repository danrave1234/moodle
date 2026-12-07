@core @core_calendar
Feature: Open calendar popup
  In order to view calendar information
  As a user
  I need to interact with the calendar

  Background:
    Given the following "users" exist:
      | username | firstname | lastname | email |
      | student1 | Student | 1 | student1@example.com |
    And the following "courses" exist:
      | fullname | shortname | format |
      | Course 1 | C1 | topics |
    And the following "course enrolments" exist:
      | user | course | role |
      | student1 | C1 | student |
    And I log in as "admin"

  @javascript
  Scenario: I view calendar details of a day with multiple events
    Given I follow "Full calendar"
    And I create a calendar event:
      | Type of event     | site |
      | Event title       | Event 1:1 |
      | timestart[day]    | 1  |
    And I create a calendar event:
      | Type of event     | site |
      | Event title       | Event 1:2 |
      | timestart[day]    | 1  |
    When I reload the page
    Then I should see "Event 1:1"
    And I should see "Event 1:2"
    And I am on homepage
    When I hover over day "1" of this month in the mini-calendar block
    And I should see "Event 1:1"
    And I should see "Event 1:2"

  @javascript
  Scenario: I view calendar details for today
    Given I follow "Full calendar"
    When I create a calendar event:
      | Type of event     | site |
      | Event title       | Today's event |
    Then I should see "Today's event"
    And I am on homepage
    And I hover over today in the mini-calendar block
    And I should see "Today's event"

  @javascript
  Scenario: The pointer can move onto the day popover without closing it
    Given the following "events" exist:
      | name               | eventtype | timestart          |
      | Hoverable event    | user      | ##today noon##     |
    And I am on homepage
    When I hover over today in the mini-calendar block
    And I hover ".popover" "css_element"
    Then I should see "Hoverable event" in the ".popover" "css_element"
    And I hover "Timeline" "block"
    And ".popover" "css_element" should not exist

  @javascript
  Scenario: The day popover still closes after a click inside it
    Given the following "events" exist:
      | name            | eventtype | timestart                        |
      | Clickable event | user      | ##first day of this month noon## |
    And I am on homepage
    When I set the focus on the "Next month" "link"
    And I press tab
    And I hover over day "1" of this month in the mini-calendar block
    And I hover ".popover-header" "css_element"
    And I click on ".popover-header" "css_element"
    Then I should see "Clickable event" in the ".popover" "css_element"
    And I hover "Timeline" "block"
    And ".popover" "css_element" should not exist

  @javascript
  Scenario: Only one day popover is open when focus moves to the next day
    Given the following "events" exist:
      | name        | eventtype | timestart                        | timeduration |
      | Short event | user      | ##first day of this month noon## | 0            |
      | Long event  | user      | ##first day of this month noon## | 86400        |
    And I am on homepage
    When I set the focus on the "Next month" "link"
    And I press tab
    And I hover ".popover-header" "css_element"
    And I press tab
    Then I should see "Long event" in the ".popover" "css_element"
    And I should not see "Short event" in the ".popover" "css_element"
    And I press the escape key
    And ".popover" "css_element" should not exist
