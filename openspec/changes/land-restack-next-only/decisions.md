# Decisions

- take-it-away: How to pass strict validation when "Restack after the base PR merged" is over 500 characters | keep the long text and leave the change out of the run; split it | split it into the requirement and two added ones | the meaning and every scenario stay the same, and strict validation is needed to start the run
- run: The shared-commit rule stops too low when a base PR was amended but never restacked | keep the rules in order; apply both and take the result nearest the tip | apply both | the spec already asks for the last commit also when the merged PR's commits were edited
