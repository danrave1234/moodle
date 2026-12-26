@mod @mod_workshop @accessibility
Feature: Workshop page headings follow a correct order
  In order to navigate workshop pages by heading with assistive technology
  As a user
  I need the headings on each workshop page to descend one level at a time

  Background:
    Given the following "users" exist:
      | username | firstname | lastname | email                |
      | teacher1 | Terry1    | Teacher1 | teacher1@example.com |
      | student1 | Sam1      | Student1 | student1@example.com |
      | student2 | Sam2      | Student2 | student2@example.com |
    And the following "courses" exist:
      | fullname | shortname |
      | Course1  | c1        |
    And the following "course enrolments" exist:
      | user     | course | role           |
      | teacher1 | c1     | editingteacher |
      | student1 | c1     | student        |
      | student2 | c1     | student        |
    And the following "activities" exist:
      | activity | name         | course | idnumber  | useexamples |
      | workshop | TestWorkshop | c1     | workshop1 | 1           |
    And I am on the "Course1" course page logged in as teacher1
    And I edit assessment form in workshop "TestWorkshop" as:
      | id_description__idx_0_editor | Aspect1 |
      | id_description__idx_1_editor |         |
      | id_description__idx_2_editor |         |

  @javascript
  Scenario: Teacher pages of a workshop have a correct heading order
    Given I am on the "TestWorkshop" "workshop activity" page
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards
    When I navigate to "Assessment form" in current page administration
    Then the "#region-main" "css_element" should meet "best-practice" accessibility standards
    And I press "Save and preview"
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards
    And I am on the "TestWorkshop" "workshop activity" page
    And I navigate to "Submissions allocation" in current page administration
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards

  @javascript
  Scenario: Student example assessment and submission pages of a workshop have a correct heading order
    Given I am on the "TestWorkshop" "workshop activity" page
    And I press "Add example submission"
    And I set the following fields to these values:
      | Title              | Example1        |
      | Submission content | Example content |
    And I press "Save changes"
    And I change phase in workshop "TestWorkshop" to "Submission phase"
    When I am on the "TestWorkshop" "workshop activity" page logged in as student1
    Then the "#region-main" "css_element" should meet "best-practice" accessibility standards
    And I click on "Assess" "button"
    And I should see "Assessed example submission"
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards
    And I set the following fields to these values:
      | grade__idx_0       | 5 / 10 |
      | peercomment__idx_0 | Fine   |
    And I press "Save and close"
    And I should see "Assessed example submission"
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards
    And I am on the "TestWorkshop" "workshop activity" page
    And I add a submission in workshop "TestWorkshop" as:
      | Title              | Submission1  |
      | Submission content | Some content |
    And I should see "My submission"
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards

  @javascript
  Scenario: Peer assessment page of a workshop has a correct heading order
    Given I change phase in workshop "TestWorkshop" to "Submission phase"
    And I am on the "Course1" course page logged in as student1
    And I add a submission in workshop "TestWorkshop" as:
      | Title              | Submission1  |
      | Submission content | Some content |
    And I am on the "TestWorkshop" "workshop activity" page logged in as teacher1
    And I allocate submissions in workshop "TestWorkshop" as:
      | Participant   | Reviewer      |
      | Sam1 Student1 | Sam2 Student2 |
    And I change phase in workshop "TestWorkshop" to "Assessment phase"
    When I am on the "TestWorkshop" "workshop activity" page logged in as student2
    And I click on "Assess" "button"
    Then I should see "Assessed submission"
    And the "#region-main" "css_element" should meet "best-practice" accessibility standards
