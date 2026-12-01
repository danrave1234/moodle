@theme_boost @javascript
Feature: Hovering over tooltips
  In order to read a tooltip when I need to move the pointer to see it
  As a user
  I need the tooltip to stay shown while the pointer is on it

  Background:
    Given I keep block drawer closed
    And I log in as "admin"
    And I follow "Dashboard"

  Scenario: A tooltip stays shown while the pointer is on it and hides when the pointer leaves
    When I hover "Open block drawer" "button" without scrolling
    And ".tooltip" "css_element" should be visible
    And I hover ".tooltip" "css_element" without scrolling
    Then ".tooltip" "css_element" should be visible
    And I should see "Open block drawer" in the ".tooltip" "css_element"
    And I hover "h1" "css_element" without scrolling
    And ".tooltip" "css_element" should not exist

  Scenario: A tooltip that the pointer is on can be dismissed with the Escape key
    When I hover "Open block drawer" "button" without scrolling
    And I hover ".tooltip" "css_element" without scrolling
    And ".tooltip" "css_element" should be visible
    And I press the escape key
    Then ".tooltip" "css_element" should not exist

  Scenario Outline: A manually configured tooltip can be hidden while the pointer is on it
    Given a manual tooltip configured in JavaScript with "<attribute>" as its data trigger
    And I hover "Manual tooltip trigger" "button" without scrolling
    And I show the manual tooltip using JavaScript
    And I should see "Manual tooltip" in the ".tooltip" "css_element"
    And I hover ".tooltip" "css_element" without scrolling
    When I hide the manual tooltip using JavaScript
    Then ".tooltip" "css_element" should not exist

    Examples:
      | attribute |
      | none      |
      | hover     |

  Scenario Outline: A tooltip that something else keeps shown can be hidden while the pointer is on it
    Given a tooltip configured in JavaScript with "<trigger>" as its trigger and a hide delay of "<delay>" ms
    And I <action> "Configured tooltip trigger" "button"
    And I hover ".tooltip" "css_element" without scrolling
    And I should see "Configured tooltip" in the ".tooltip" "css_element"
    When I hide the configured tooltip using JavaScript
    Then ".tooltip" "css_element" should not exist

    Examples:
      | trigger     | delay | action   |
      | click hover | 0     | click on |
      | hover       | 30000 | hover    |

  Scenario: A delayed tooltip stays shown while the pointer is on it when another trigger loses focus
    Given a tooltip trigger "Delayed trigger" configured in JavaScript with "hover" as its trigger and a hide delay of "2000" ms
    And a tooltip trigger "Focused trigger" configured in JavaScript with "focus" as its trigger and a hide delay of "2000" ms
    And I set the focus on the "Focused trigger" "button"
    When I hover "Delayed trigger" "button" without scrolling
    And I hover "//div[contains(@class, 'tooltip')][contains(., 'Delayed trigger tooltip')]" "xpath_element" without scrolling
    And I press the tab key
    And I wait "3" seconds
    Then "//div[contains(@class, 'tooltip')][contains(., 'Delayed trigger tooltip')]" "xpath_element" should be visible
    And "//div[contains(@class, 'tooltip')][contains(., 'Focused trigger tooltip')]" "xpath_element" should not exist

  Scenario: A delegated tooltip stays shown while the pointer is on it
    Given a tooltip with a delegated hover trigger
    When I hover "Delegated tooltip trigger" "button" without scrolling
    And I should see "Delegated tooltip" in the ".tooltip" "css_element"
    And I hover ".tooltip" "css_element" without scrolling
    Then I should see "Delegated tooltip" in the ".tooltip" "css_element"
    And I hover "h1" "css_element" without scrolling
    And ".tooltip" "css_element" should not exist

  Scenario: A tooltip stays shown while its trigger has focus
    # Setting the focus also moves the pointer onto the button, so move both off it before hovering.
    Given I set the focus on the "Open block drawer" "button"
    And I press the shift tab key
    And I hover "h1" "css_element" without scrolling
    And ".tooltip" "css_element" should not exist
    When I hover "Open block drawer" "button" without scrolling
    And I hover ".tooltip" "css_element" without scrolling
    # The focus returns to the button while the pointer stays on the tooltip.
    And I press the tab key
    And the focused element is "Open block drawer" "button"
    And I hover "h1" "css_element" without scrolling
    Then I should see "Open block drawer" in the ".tooltip" "css_element"
    And I press the shift tab key
    And ".tooltip" "css_element" should not exist

  Scenario: A tooltip stays shown while its trigger has focus and another tooltip opens
    Given the following "course" exists:
      | fullname  | Course 1 |
      | shortname | C1       |
    And the following "blocks" exist:
      | blockname    | contextlevel | reference | pagetypepattern | defaultregion |
      | online_users | Course       | C1        | course-view-*   | side-pre      |
    And I am on "Course 1" course homepage
    And I change window size to "large"
    And I click on "Close course index" "button"
    # Setting the focus also moves the pointer onto the button, so move both off it before hovering.
    And I set the focus on the "Open block drawer" "button"
    And I press the shift tab key
    And the focused element is "Open course index" "button"
    And I hover "h1" "css_element" without scrolling
    When I hover "Open block drawer" "button" without scrolling
    And I hover "//div[contains(@class, 'tooltip')][contains(., 'Open block drawer')]" "xpath_element" without scrolling
    And I press the tab key
    And the focused element is "Open block drawer" "button"
    And I hover "Open course index" "button" without scrolling
    Then "//div[contains(@class, 'tooltip')][contains(., 'Open course index')]" "xpath_element" should be visible
    And "//div[contains(@class, 'tooltip')][contains(., 'Open block drawer')]" "xpath_element" should be visible
    And the "aria-describedby" attribute of "Open block drawer" "button" should be set

  Scenario: A tooltip hides when its trigger is hidden
    Given the following "course" exists:
      | fullname  | Course 1 |
      | shortname | C1       |
    And I am on "Course 1" course homepage
    And I change window size to "large"
    And I click on "Close course index" "button"
    And I hover "Open course index" "button" without scrolling
    And I should see "Open course index" in the ".tooltip" "css_element"
    When I click on "Open course index" "button"
    And I should not see "Open course index"
    And I click on "Close course index" "button"
    Then I should not see "Close course index"

  Scenario: A tooltip that the pointer is on hides when its trigger is hidden
    Given a tooltip trigger "Hidden trigger" configured in JavaScript with "hover" as its trigger and a hide delay of "0" ms
    And I hover "Hidden trigger" "button" without scrolling
    And I hover ".tooltip" "css_element" without scrolling
    And I should see "Hidden trigger tooltip" in the ".tooltip" "css_element"
    When I hide the "Hidden trigger" tooltip trigger using JavaScript
    Then I wait until ".tooltip" "css_element" does not exist

  Scenario: A tooltip hides when its trigger moves away from the pointer
    Given a tooltip trigger "Moving trigger" configured in JavaScript with "hover" as its trigger and a hide delay of "0" ms
    And I hover "Moving trigger" "button" without scrolling
    And I should see "Moving trigger tooltip" in the ".tooltip" "css_element"
    When I move the "Moving trigger" tooltip trigger away using JavaScript
    Then I wait until ".tooltip" "css_element" does not exist
