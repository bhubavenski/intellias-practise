export const DEMO_POSTS: DemoPost[] = [
  {
    author: "ivan",
    title: "What Clean Code still gets right",
    summary:
      "Some of the rules have aged, but the chapter on names is still the one I quote most.",
    body: `I reread Clean Code for our team's book club, expecting to argue with most of it. I first read it years ago as a junior developer, when it felt like a set of commandments. This time I had a few more scars, and I wanted to know which of the commandments had earned their place and which had only sounded confident. Some advice has aged: short functions at any cost, comments as a failure. But the chapter on meaningful names holds up completely, and it is the one I want to write about.

The core idea of that chapter is simple. A name should tell you why a thing exists, what it does and how it is used. If a name needs a comment, the name has failed. We all know this, and almost nobody does it consistently, because naming is slow and the editor is waiting. We type d, or data, or result, or handle, and we promise ourselves we will come back. We do not come back. The name stays for years, and every person who reads that line pays a small tax for it.

Here is the example that made it real for our team. We had a function that returned a list of numbers, and the variable that held it was called list2. Nobody remembered why there was a list1. When we finally followed the trail, list1 turned out to be the invoices that were overdue and list2 the invoices that were overdue and disputed. Renaming them took two minutes. Finding out what they meant took the better part of an afternoon, and the person doing it was a new colleague on her third day, who could not ask anyone because everyone assumed the names were obvious.

That is the argument for names in one story. A name is documentation that cannot go out of date in a separate file, because it lives exactly where the code does. When it is good, the reader never has to leave the line. When it is bad, the reader leaves the file, opens the tests, searches the history, and asks a colleague, and each of those trips costs more than the minute you saved by typing d.

The book gives a handful of rules, and rereading them I found that I still follow most of them without thinking, which is the best sign that a piece of advice was worth reading. Use intention-revealing names. Avoid disinformation: do not call something accountList if it is not a list. Make meaningful distinctions: if two names differ only by a number or by a noise word like Info or Data, the reader will assume they differ in some way and then waste time looking for it. Use pronounceable names, because you will say them out loud in meetings. Use searchable names, because a single-letter variable cannot be found with the search box, and a constant buried in an expression as 7 cannot be told apart from every other 7.

I want to be honest about the rules I now think are overstated. The book has a dislike of prefixes and of anything that smells of Hungarian notation, and in a typed language that is mostly right, because the compiler already knows the type. But in a codebase with several layers, a small amount of structure in a name can save a lot of confusion. We have userId, which is a number from our database, and externalUserId, which is a string from a provider. If we had insisted on calling both of them id, we would have shipped a bug the first week. So the rule I took from the book is not to avoid structure, but to make sure that every piece of the name carries information.

Another place where I disagree is length. The book says that the length of a name should match the size of its scope, and I agree with that: a loop counter in a three-line loop can be i, and a field that is used across a whole module deserves a full phrase. But I have seen people take the opposite lesson and write names that are sentences, and those are just as hard to read, because the eye has to parse them every time. A good name is as long as it needs to be to be unambiguous in its scope, and then it stops.

What I liked most is that the chapter treats naming as a design activity rather than a cosmetic one. If you cannot name a function without using the word and, it probably does two things. If you cannot name a class without a vague word like Manager or Processor, you probably do not yet know what its responsibility is. In that sense a name is a small test of your own understanding. When I get stuck on a name, I now treat it as a signal that I should step back and look at the design, not as a problem to solve with a thesaurus.

We tried an experiment after the book club. For two weeks, in every pull request, we reviewed the names first, before the logic. The reviewer read only the names of the functions, variables and types in the diff, and wrote down what they thought the change did. Then they read the code and checked whether they had been right. It sounds silly, and for the first few reviews it felt silly. But the results were surprising. In about one pull request out of three, the reviewer's guess from the names was wrong in a way that pointed to a real problem: a function that did more than its name said, a flag that meant the opposite of how it was named, a type that was reused for something else.

The side effect we did not expect was that the reviews got shorter. When the names were good, the reviewer understood the structure of the change in a minute, and the rest of the review was about the few places where the logic was truly difficult. When the names were bad, the review became a conversation about what the code was supposed to do, and that conversation happened before the code was merged rather than six months later in an incident call. Several of us noticed that we were also writing better names in the first place, because we knew that someone would read them cold.

Of course there are parts of the book I would not hand to a beginner without a warning. The advice that functions should be very small and do one thing is good, but taken literally it produces code where you have to jump through twelve tiny functions to follow one idea, and the names of those functions then have to carry too much weight. The advice that comments are a failure to express yourself in code is half right: a comment that repeats the code is noise, but a comment that explains why a surprising decision was made is some of the most valuable text in a codebase. I would say to a beginner: read the names chapter twice, read the functions chapter once and argue with it.

There is also a point about the era. The book was written when the typical project was a large object-oriented application with long-lived classes, and some of the examples show that. Today much of our code is small modules, typed data, and functions that are composed rather than inherited. Yet the names chapter survives that change entirely, because it is not about objects. It is about the relationship between a person and a piece of text, and that has not changed.

So what did the club decide? We agreed to keep three of the rules as written in our team guidelines: names should reveal intent, names should be searchable, and the same concept should have the same name everywhere. For example, in our code a person who logs in was a user in the API, an account in the billing service and a member in the front end. Nobody was wrong, but a new developer had to learn a small translation table before they could read a single feature. We chose user and renamed the others over the course of a month, a few at a time, each in its own tiny pull request, so that no one had to read a large rename.

If you only have time for one chapter of Clean Code, make it this one. It is short, it is practical, and you can apply it today to the file you have open. Pick one name that you wrote this week and that you already suspect is vague. Ask what a person who has never seen the project would think it means. If the honest answer is not what you meant, change it before you close the file. It costs a minute now, and it saves someone else an afternoon later, who, with luck, will be you.`,
    bookKey: "OL17618370W",
    tags: ["Software engineering", "Programming"],
    visibility: "public",
    daysAgo: 21,
    cover: "code-on-a-dark-screen.jpg", // https://unsplash.com/photos/evzHeMgbKOg
  },
  {
    author: "ivan",
    title: "Refactoring in small steps",
    summary:
      "Fowler made me stop rewriting and start moving one small piece at a time.",
    body: `The biggest lesson of Refactoring isn't any one technique. It's the rhythm: change one small thing, run the tests, commit, repeat. Martin Fowler describes refactoring as changing the structure of code without changing its behavior, and the second half of that sentence is the one people forget. If the behavior changes, it is not a refactoring, it is a rewrite with a nicer name. The discipline of the book is to keep those two activities apart, and to do the second only when the first has made it easy.

I came to the book for a practical reason. We had a module in our billing service that everyone was afraid to touch. It was about nine hundred lines long, it had grown over four years, and it calculated what a customer owed after discounts, taxes, partial refunds and a handful of special cases for old contracts. Every few months someone had to change a rule in it, and every time the change took a week, mostly spent reading and being nervous. Two people had left the team since it was written. The tests covered the happy path and not much else.

My first instinct, which I suspect is common, was to rewrite it. I even had a diagram. The book gently talked me out of it. A rewrite throws away everything the old code knows, including the many small fixes that look ugly and exist for a reason that nobody remembers. It also delays all the value until the end, and in my experience the end is always later than you planned. The alternative the book describes is slower to start and much safer: make the old code easier to understand in tiny steps, and let the structure emerge.

The first step, and it is a step the book is stubborn about, is to have tests. Not perfect tests, but enough of them to tell you when you have changed behavior. For our module I wrote what Michael Feathers would call characterization tests, though I only knew that name later. I fed the code a few dozen real invoices from last year, recorded what it returned, and asserted that it kept returning exactly the same numbers. These tests did not prove that the code was right. They proved that I had not changed it, and that is exactly the property a refactoring needs.

Then came the part that felt almost too easy. I started with the smallest, most boring moves in the catalog. Rename a variable so that it says what it holds. Extract a few lines into a function with a clear name. Replace a magic number with a named constant. Inline a function that adds nothing. After each move I ran the tests, which took under ten seconds, and committed. The commit messages were dull on purpose: rename total to amountAfterDiscount, extract calculateTax, move the refund rules into their own function.

The rhythm matters more than any single move. When a step is small, a failure is cheap to understand: you made one change, so that change is the cause, and you can undo it with one command. When a step is large, a failure is a mystery, and the fastest fix is often to give up and revert an hour of work. Fowler says that refactoring is a series of small steps, each of which leaves the program working, and that the speed comes from never having to debug. I did not believe that sentence until I tried it, and then I could not stop noticing that it was true.

Forty tiny commits later the module was readable. Nothing clever had happened. The long method had become a dozen short ones with names that told the story of an invoice: gather the lines, apply the discounts, add the tax, subtract the refunds, round at the end. A conditional that had been repeated in five places had become one function. A group of four values that always traveled together had become a small type. And at no point was the build red for more than a minute.

What surprised me was what the tidy-up revealed. Once the code was readable, I could see two real bugs that had been hiding in the noise: one rounding rule that was applied twice for a certain kind of discount, and one case where a refund was subtracted before the tax instead of after. We had been living with both for years, and customer support had a name for the complaints. Neither bug was findable when the logic was a wall of nested conditions. Both were obvious when it was a list of short, named steps.

This is where the book's distinction between refactoring and changing behavior paid off again. I did not fix the bugs inside the refactoring. I wrote down each one, finished the structural work, and then fixed them as separate commits with their own tests, each clearly labeled as a behavior change. That way, if finance asked why the numbers had moved, the history answered the question in one line instead of buried in a commit called cleanup.

There is a cultural point I want to make too. Our team used to treat refactoring as a special project that needed permission and a ticket. The book argues for the opposite: refactoring is part of ordinary work. You do it when you add a feature, because the feature is easier to add after you have shaped the code, and you do it when you fix a bug, because the bug is easier to find in clear code. Kent Beck's phrase, which Fowler quotes, is to make the change easy, then make the easy change. We have started to use that sentence in planning. Sometimes the honest estimate for a small feature is a day of preparation and ten minutes of actual change, and it is better to say so out loud.

Of course, not everything in the catalog is equally useful, and I will admit that I have not used half of it. Some refactorings are for object-oriented designs that we do not have. Others are so natural that you do them without a name. The names still help, because they let a team talk about changes precisely. Saying that a pull request is just an extract function and a rename tells the reviewer what to look for and, more importantly, what not to worry about. A reviewer who knows that no behavior should change can read quickly and focus on whether that is true.

A few practical things I would pass on to anyone who wants to try this on frightening code. First, get the tests before touching anything, even if they are crude. Second, commit after every step that works, so that you can always return to a green state. Third, keep the steps small enough that you could explain each one in a sentence. Fourth, do not mix cleanup with features in the same commit, because your reviewers and your future self will want to separate them. Fifth, stop when the code is good enough for the change you came to make. Refactoring has no natural end, and the temptation to keep polishing is real.

I also learned something about fear. The reason that module was frightening was not that it was complicated. It was that nobody could tell whether a change was safe. Tests and small steps turned that fear into a routine. Today a junior colleague changed one of its rules in an hour, with confidence, and nobody asked me for permission or reassurance. That is the best review I can imagine for the book, and it is why I now keep a copy at my desk.`,
    bookKey: "OL17820325W",
    tags: ["Software engineering", "Testing"],
    visibility: "public",
    daysAgo: 9,
    cover: null,
  },
  {
    author: "ivan",
    title: "The Pragmatic Programmer's tracer bullets",
    summary: null,
    body: `Tracer bullets: build a thin version of the whole path first, end to end, then thicken it. It's the opposite of finishing the database layer before anyone has seen a screen. The Pragmatic Programmer borrows the image from machine guns that fire glowing rounds between the regular ones, so that the gunner can see where the shots are landing and correct the aim in real time. The alternative, calculating the trajectory in advance and firing blind, is what most software plans look like.

The idea is easy to state and surprisingly hard to practice. You pick a real, small feature that touches every layer of the system: the user interface, the API, the business logic, the storage, and the deployment. You build the thinnest possible version of it, with hard-coded values where needed, and you make it work from the first click to the last row in the database. The code is not a prototype to be thrown away. It is the skeleton of the real system, and you keep it and grow it.

We used it for our sign-up flow this sprint, and the first demo came a week earlier than usual. I want to describe how that went, because the details are where the idea became convincing for me. In the past, we would have split the work by layer. One person would build the database tables and the repository, another would write the API, a third would make the form. Each part would be tested in isolation, and the integration would happen in the last few days, which is exactly when the surprises show up. That is the schedule that produces the sentence it works on my machine.

This time, on the first day, we agreed on the thinnest possible sign-up: a form with an email and a password, a single endpoint, and one row in a table. No validation beyond the minimum, no email confirmation, no nice errors. By the end of the afternoon a person could open the page in a browser, type in two fields, press the button and see the new row in the database. It was ugly. The password handling was a placeholder that we had written on the whiteboard as a reminder to replace. But the whole path existed, and it was deployed to a shared environment, where the product owner could try it.

That is when the surprises arrived, and they arrived cheaply. The first one was about the deployment: the environment variables that the API needed were not set in the shared environment, and nobody had written down which ones. We fixed that on day one, in ten minutes, rather than on the last day, in a panic. The second was about cross-origin requests, which the browser blocked, as it always does the first time. The third was a real design question: the form was sending the email as typed, and the database was case-sensitive, so the same person could sign up twice. A conversation that would normally have happened in a code review at the end of the sprint happened in the first hour, with a working system on the screen.

The value of the tracer is exactly this early contact with reality. The book is careful to say that tracer bullets are different from prototypes. A prototype explores one risky aspect, often in a throwaway way, to answer a question: can this library handle our load, does this layout make sense to users. A tracer is the first slice of the production system. If a tracer turns out to be wrong, you adjust the aim; you do not start over. That means you write it with the same care as everything else, just with less of it.

There is also a psychological effect that I did not expect. Working software on day one changes how the team talks. Instead of arguing about what the system should do in the abstract, we argued about what the running thing did right now. People who rarely spoke up in planning meetings had opinions as soon as they could click on something. The product owner, who had always found our diagrams hard to read, started sending messages like could the button say Create account instead, and that kind of feedback is gold, because it is specific and it is early.

Once the thin path existed, thickening it became a series of small, safe steps, much like the rhythm in Fowler's book. We added validation to the form and to the API, and tested both. We replaced the placeholder password handling with proper hashing. We added the email confirmation as a second tracer: a thin path from the sign-up through a queue to an outgoing message, shown first with the message written to a log file, then sent through a real provider. At each stage there was something that worked and could be demonstrated, so progress was visible rather than promised.

I should say what tracer bullets do not do. They do not remove the need for design. You still have to decide what the layers are and how they talk to each other, and a bad decision in the skeleton is expensive to change once everything hangs from it. What the approach gives you is a way to test your design decisions with real code before you have invested too much in them. If the API shape turns out to be awkward for the form, you find out when there are two fields and one endpoint, not when there are forty fields and twelve endpoints.

They also do not replace estimating, though they change it. Before, our estimates were guesses about how long each layer would take. Now the first tracer gives us a measured number: how long it takes this team, with this stack and this deployment process, to get a thin slice into a shared environment. If that takes three days when we expected one, we learn something important about our delivery pipeline, and we learn it in week one.

Another thing that the book mentions, and that we noticed, is that tracers help to find the missing parts of the system. Sometimes the end-to-end path crosses something that nobody owns: a service whose team is busy, a permission that has to be requested, an environment that does not exist yet. Those are the risks that kill schedules, and they are invisible in a plan organized by layers. A tracer walks straight into them.

If you want to try this, my advice is practical. Choose a feature that is real but small, and agree on what the thinnest honest version is. Include deployment from the start, since a feature that cannot be deployed is not finished. Hard-code what you must, but leave a visible mark, a comment or a ticket, so that the shortcuts are replaced rather than forgotten. Show it to someone outside the team as soon as it runs. And resist the urge to polish the first slice: its job is to teach you where you are wrong, not to impress anyone.

The sprint ended the way I had hoped. Sign-up shipped on time, with fewer last-minute fixes than I can remember in a long while. The team's mood was better, which I count as a result, since mood is what you notice first when a process is working. And the book went back on the shelf with a slip of paper in it at the chapter on tracer bullets, for the next colleague who asks how we decided to start with the ugly version.`,
    bookKey: "OL5748544W",
    tags: ["Programming"],
    visibility: "public",
    daysAgo: 1,
    cover: null,
  },
  {
    author: "maria",
    title: "Two systems, one decision",
    summary:
      "How Kahneman changed the way I run product reviews: slower questions, fewer anchors.",
    body: `Thinking, Fast and Slow describes two ways we think: fast and intuitive, slow and deliberate. Daniel Kahneman calls them System 1 and System 2, and he is careful to say that they are a convenient story rather than two parts of the brain. System 1 works automatically and without effort: it recognizes a face, finishes the phrase bread and, and has a feeling about whether a plan is good. System 2 is the one that does the arithmetic, checks the argument, and gets tired. Most product decisions I've seen were made by the fast one, then defended by the slow one.

That last sentence is the one that changed how I work, so let me explain what I mean. In a typical product review, someone proposes a direction. People react within seconds, because a proposal is easy to have a feeling about. The senior person in the room says what they think, and the feeling hardens into a position. Then the discussion begins, and it looks like analysis: we compare options, we cite data, we list risks. But if you watch carefully, the analysis mostly collects evidence for the position that was already taken. Kahneman has a name for a part of this: the confirmation bias, the tendency to look for support for what we already believe. The slow system is not a judge. It is more often a lawyer.

The book is full of experiments that show how strong and how invisible these effects are. The one that stayed with me most is the anchoring effect. People are asked whether a certain number is higher or lower than the answer to a question, for example the age of Gandhi when he died, or the height of the tallest redwood, and then asked for their own estimate. Their estimates are pulled toward the number they were shown, even when that number was obviously random, even when it was produced by spinning a wheel in front of them. Experts are affected too, including real estate agents estimating the value of a house after seeing a listing price.

Now think about what happens in a meeting when someone says, how long will this take? The first person answers three weeks. For the rest of the discussion, three weeks is the anchor. The person who thinks it is two months will soften their number to six weeks, and the person who thinks it is ten days will say two weeks and feel generous. Nobody is lying, and nobody is stupid. This is how the mind works. And the estimate that comes out of the room will be closer to three weeks than the average of what each person privately believed.

We now ask everyone to write their estimate down before the discussion starts. The first number said out loud no longer anchors the whole room. It takes one minute. Each person writes a number on a sticky note or in a shared document, nobody looks at the others, and then we reveal them together. This is a version of what the planning poker technique does, and it is related to what Kahneman describes in a later chapter about structured decision-making, where he recommends that a group collect independent judgments before the discussion rather than after.

The results were interesting. In the first review where we tried it, the estimates for one feature ranged from one week to six, which we would never have seen with the old method, because the loudest early voice would have set the range. The spread was itself useful information. It told us that we did not share an understanding of the feature, and the next twenty minutes were spent on what it included, not on negotiating a number. Once we agreed on the scope, the second round of estimates converged to two to three weeks, and the final number was one that everyone could defend.

Another idea from the book that we have started to use is the premortem, which Kahneman attributes to Gary Klein. Before a decision is made, you ask the group to imagine that it is a year later, the project has failed, and everyone has to write down the reasons why. This sounds like a trick, and it is one, but it works because it gives permission to people who have doubts. In a normal meeting, doubting a plan that the group is excited about feels disloyal. In a premortem, finding the weakness is the task. We found three risks in our last planning session that no one had mentioned in a week of normal discussion, one of which changed the order of the work.

Kahneman also writes about the planning fallacy, our habit of making forecasts that are close to the best case and ignoring what usually happens to projects like ours. The remedy he recommends is the outside view: instead of reasoning from the details of this project, ask how long similar projects have taken, and start from that base rate. We keep a short table of past features with the estimated and actual durations. It is humbling. For most kinds of work, our actual time is around one and a half times our estimate, and when we adjust for that, our promises to other teams get more reliable without anyone working harder.

I do not want to give the impression that the book is a manual for better meetings; it is much broader, and it is sometimes pessimistic about our ability to fix ourselves. Kahneman himself says that he has not become much better at avoiding the biases that he studied, and that the best hope is organizational: build processes that catch errors, rather than trying to be more rational in the moment. That seems right to me. It is easier to change a meeting format than to change a mind.

A few cautions. Some of the studies in the book, particularly those on priming, have not held up well in later attempts to replicate them, and Kahneman acknowledged this in public. I read the book with that in mind, and I find that the central ideas, such as anchoring, loss aversion and the planning fallacy, remain well supported and useful. It is also worth saying that fast thinking is not the enemy. Intuition built on long experience in a stable environment is often excellent, and the book says so: a chess master or an experienced nurse can see a problem before they can explain it. The trouble is that intuition feels the same whether it is based on skill or on wishful thinking, and a meeting room is not a place that gives quick feedback.

So here is what I changed in how I run reviews. Estimates are written before they are discussed. Every large decision gets a premortem. We start with the base rate and then adjust. And I try to ask questions that are slow on purpose: what would we have to believe for this to be the right choice, and what would change our minds? The meetings are not shorter, but they are better, and fewer of the decisions need to be taken twice. If you manage a product, or even just attend meetings, this book will make you notice patterns you had stopped seeing, and that is worth a lot of slow reading.`,
    bookKey: null,
    tags: ["Psychology", "Product management"],
    visibility: "public",
    daysAgo: 14,
    cover: "forking-forest-path.jpg", // https://unsplash.com/photos/u0vgcIOQG08
  },
  {
    author: "maria",
    title: "Doors, kettles and onboarding flows",
    summary:
      "If people push a door that should be pulled, the door is wrong. Our onboarding had a few of those.",
    body: `Norman's examples are doors and kettles, but every one of them maps to software. The Design of Everyday Things opens with a door that cannot be operated without a sign: a flat plate where you should push, a handle where you should pull, and a person standing in front of it, pulling at the wrong one and feeling stupid. Norman's point is that the person is not stupid. When users get something wrong again and again, the design is telling them the wrong thing.

The book gives names to the ideas that make this precise. An affordance is what an object allows you to do: a handle affords pulling, a flat plate affords pushing. A signifier is the cue that tells you where the action should happen: the shape of the handle, a label, a strip of color. Mapping is the relationship between a control and its effect: four burners on a stove and four knobs, arranged in the same pattern, so that you know which knob heats which burner without reading anything. Feedback tells you that the action was received. And the conceptual model is the picture in your head of how the thing works, which the design either supports or fights.

When I first read these terms I thought they were fancy words for common sense. Then I looked at our onboarding flow with them in mind, and I could not stop seeing the problems. We had a sign-up form with a primary button that was a pale gray, because the design system used gray for disabled states and the button was disabled until the form was valid. A person who had filled in everything correctly saw a gray button that looked disabled, because it was, in the moment between typing and validation, and some of them simply waited. We had a field labeled Handle, which to us meant the public username, and which some people filled with their email address. We had a second step that said Continue, and a third that said Next, and no one could tell whether these were different things.

We decided to watch before we fixed anything. We recruited five new users, people who had never seen the product, and asked them to sign up without helping them. We sat behind them, not saying a word, which is much harder than it sounds; I had to sit on my hands. We wrote down every hesitation, every wrong click, and every sigh. Norman would call that observing behavior rather than asking opinions, and he is firm that the two are very different. People are poor at explaining why they did something, but they are very reliable at showing you where they got stuck.

Three of them looked for a button that didn't exist. After filling in the form, they scrolled down looking for a Create account button, and found only the gray Continue. One said, out loud, I think I'm supposed to log in now, and went to the login page. Another typed her email into the Handle field, got an error that said the handle could not contain an at sign, and then looked at the screen for a long time without any idea what to do next. In the post-session interview she said, I assumed it was my fault. That sentence is the heart of Norman's argument. People blame themselves for failures of design, and they do it so consistently that a team that relies on complaints will never find the problems.

The fixes were small. The button now says Create account, and it is always enabled; if the form is incomplete, pressing it shows what is missing next to the fields. The field is called Username, with a short example underneath it, and the error message says what is allowed instead of what is wrong. The steps are named after what happens in them, not after the order they come in. None of this needed new technology, and the changes took two days. The next group of five users all finished the flow, and the only hesitation we noticed was a pause at the password field, which we are working on now.

I want to point out what Norman says about error, because it changed how I write messages. He argues that most human error is really design error: if the system lets a reasonable person make a mistake, then the system is at fault. He distinguishes slips, where you intended the right thing and did something else, from mistakes, where your plan itself was wrong, and each needs a different cure. For slips, you make the wrong action hard to do or easy to undo. For mistakes, you improve the information and the conceptual model. When you read an error message with this distinction in mind, you can tell which kind it is trying to prevent, and often that it is preventing neither.

Another idea that I now use daily is the gulf of execution and the gulf of evaluation. The gulf of execution is the gap between what a person wants to do and what the system lets them do: can they figure out how to start? The gulf of evaluation is the gap between what the system does and the person's understanding of it: can they tell what happened? Good design narrows both. When we test a screen, I now ask two questions. Can someone tell what to do here without help? After they do it, can they tell what changed? If either answer is no, there is a design problem, no matter how clean the screen looks.

The book is not a manual for interfaces, and its examples are often physical: faucets, light switches, airplane cockpits, the way that a nuclear plant's controls led to an accident. But this is what makes it useful. When you study a bad door, you see the principle without the distraction of your own product, and then you recognize it at home. I have started to notice things on my commute that I had stopped seeing: a ticket machine with three slots that look identical, a bus button that is red on one side of the door and invisible on the other.

A small criticism. The later chapters, about the business of design and the role of standards, are less interesting to me than the first half, and some of the technology examples are dated. But the early chapters are as fresh as ever, and the revised edition has useful new material on how the same principles apply to screens and voice interfaces.

If you build anything that people use, I recommend reading the first four chapters and then testing something with five people, silently. You do not need a lab or a budget. You need a task, a person who has not seen your work, and the discipline to keep quiet while they struggle. What you learn in an hour will be more valuable than a month of internal debate. And when someone fails, remember the door: it was not their fault, and it is your chance to make the next person's morning a little easier.`,
    bookKey: null,
    tags: ["Design", "Psychology"],
    visibility: "public",
    daysAgo: 7,
    cover: "glass-door-with-a-push-sign.jpg", // https://unsplash.com/photos/55ZdeceBz24
  },
  {
    author: "maria",
    title: "Notes for my next roadmap review",
    summary: null,
    body: `Ask for written estimates before the meeting. Bring the user interviews, not my summary of them. Leave the last ten minutes for what we decided not to do.

I am writing these notes for myself, because the last roadmap review went badly and I want to understand why before the next one. They are private on purpose. Some of what is in them is unfair to people I like, and I want to be able to say it plainly here and then say it better in the room.

First, what happened. We had two hours, twelve people and a list of fourteen items. We got through six. The first item took forty minutes, because the discussion about it became a discussion about priorities in general, and by the time we got to the items that mattered most to customers, people had started to check their phones. At the end we had a list that was longer than the one we started with, and no one could say what had been removed. Two weeks later, three teams had different memories of what had been agreed.

The problem is not that people are unprepared or uninterested. The problem is that the meeting has no structure that protects the important parts of the discussion, so the loudest and earliest topic takes all the time. This is the same lesson I took from the book on thinking fast and slow: the first number said out loud sets the tone, and the first topic discussed sets the agenda. A fix that is only about being more disciplined in the moment will not last. The fix has to be in the shape of the meeting.

So, the first change. Ask for written estimates before the meeting. For every item that has a cost, each person who will build it sends a number and a one-line reason to a shared document, privately, a day before. In the room, we see the spread first. If the numbers agree, we move on in thirty seconds. If they do not, that item gets time, and the discussion starts from the difference, which is where the information is. I have done this once as an experiment with a smaller group and it saved us about twenty minutes and one argument.

The second change. Bring the user interviews, not my summary of them. When I present a summary, I am inserting my own interpretation between the team and the customer, and I do not always notice that I am doing it. I choose the quote that fits the story. I forget the one that complicated it. Two engineers told me last week that they had never heard a customer describe the problem in their own words, and that they would have designed something else if they had. So, for the next review, each proposal comes with two or three short clips or verbatim quotes, and I will say which ones I think matter and why. People can disagree with my reading because they have seen the source.

The third change is the one I am most excited about. Leave the last ten minutes for what we decided not to do. A roadmap is as much a list of refusals as a list of promises, and the refusals are almost never written down. When they are not written down, they come back: the same request in three meetings, the same half-decision revisited, the same stakeholder surprised that their feature is not in the quarter. If we end every review by naming what we are explicitly not doing this quarter, and why, then the conversation is already had when someone asks about it. It is also a good test of the whole discussion: if we cannot name anything we are not doing, we have not made a decision, we have made a wish list.

Now a few things about how to run the room that I want to remember. State the purpose of the meeting at the start, in one sentence: by the end of this hour we will have decided the order of the next quarter's three largest items. Put the items in the order of the decisions, not the order of who asked first. Use a timer, visible to everyone, and tell people it exists. When an item goes over, ask the group whether to extend it, taking time from another item, rather than letting it slide silently. Name a person who writes down decisions during the meeting and reads them back at the end.

I also need to remember that some topics do not belong in a roadmap review. The one that took forty minutes was really a question about how the company decides between short-term revenue and long-term platform work. That is a legitimate question and a hard one, but it cannot be settled in a meeting about the next three months, and it should have been taken offline with the three people who have the authority to answer it. A good facilitator recognizes a parked topic and parks it with a name and a date, so that the person who raised it knows it is not forgotten.

There is a list of questions I want to ask myself before each review. Who is not in the room that should be? Which item here depends on another team, and have they been told? What do we know about this item that comes from a customer, and what do we know that comes from our own opinion? What is the smallest version of this that would teach us something? What would I cut if we had half the time? These are easy to forget when the calendar is full, so I will write them at the top of the document that I share.

I should be fair to myself, too. The review was not all bad. Two items were settled quickly and well, and one engineer, who is normally quiet, made a point about migration risk that changed the plan. I want to find out what made that possible. I think it was that the item came with a concrete example and a short written proposal that she had read in advance. When the material is prepared, the quiet people contribute; when it is not, the room belongs to whoever talks fastest.

One more note, about follow-up. After the meeting, within a day, I send a message with the decisions, the things we decided not to do, the owners and the dates. Not minutes, which nobody reads, but a list short enough to remember. I will ask people to reply only if they disagree, and I will treat silence as agreement only after two working days. If a decision is disputed later, we look at the list, and we change it knowingly, with a new line, not by drift.

I will test all of this at the next review and then rewrite these notes with what worked. The point of keeping them private is that they can be honest and unfinished. If the changes help, I will turn them into a one-page guide for the other product managers. If they do not, I will have a record of what I tried, which is better than another vague feeling that the meeting could have gone better.`,
    bookKey: null,
    tags: ["Product management"],
    visibility: "private",
    daysAgo: 3,
    cover: "sticky-notes-on-a-whiteboard.jpg", // https://unsplash.com/photos/AmhxmYXwbZM
  },
  {
    author: "elena",
    title: "Why I reread The Mythical Man-Month",
    summary:
      "Fifty years old, and still the best explanation of why late projects get later.",
    body: `Brooks's law says that adding people to a late project makes it later. Everyone quotes it; few remember why: new people need time to learn, and every new person adds paths of communication. The Mythical Man-Month was published in 1975, drawing on Fred Brooks's experience managing the development of the IBM System/360 operating system, and I have now read it three times at different stages of my career. Each time I find that the problems it describes are still in the room with me, wearing different clothes.

Let me start with the reasoning behind the law, because it is more careful than the slogan. The title comes from a mistake that Brooks calls the man-month: the idea that work can be measured in a single unit, so that a task that takes one person twelve months should take twelve people one month. That is true only when the work can be divided without any need for the workers to talk to each other, like reaping a field. Software is not like that. When a task has sequential constraints, like bearing a child, adding women does not shorten the nine months. And when a task has many interrelated parts, the cost of communication grows quickly. If n people must coordinate, the number of pairs between them is n times n minus one, divided by two. Three people have three pairs. Ten people have forty-five.

On top of the communication cost, there is the training cost. A new person on a late project does not help in the first weeks; they need to be taught by the people who are already behind schedule. Brooks estimates the effect and concludes that for a project already in trouble, the likely result of adding people is to make the delay worse, at least for a while. That is a statement about a specific situation, and it is often misquoted as if it said that more people never help. They can help, if the work is partitioned well and the addition is made early enough. The law is a warning about panic, not about teams.

The part of the book that surprised me this time was the chapter on the surgical team. Brooks cites Harlan Mills's proposal: instead of having ten programmers who are all equal, organize them like a surgical team, in which one surgeon does the cutting and everyone else supports. The surgeon is the chief programmer who designs and writes the critical code. There is a copilot who can take over, an administrator, an editor, two secretaries, a program clerk, a toolsmith, a tester and a language lawyer. The names are dated and some roles have vanished, but the principle is striking: One person writes the critical code, and everyone else makes that person faster.

The reason this struck me is that most of the teams I have worked in were organized on the opposite principle, that every developer should be able to do everything, and every task should be split into small pieces and distributed. There is real value in that, because it reduces dependence on individuals, and Brooks does not deny the downside of the surgical team, which is that it requires an exceptional surgeon. But he points at something that I recognize: the difference in productivity between the best and the average programmer is large, and no amount of coordination can replace a design that is held in a single head.

That leads to his argument about conceptual integrity, which I consider the most important idea in the book. A system whose design reflects one set of ideas, even if it omits some features, is better than one that has many good ideas that are independent and uncoordinated. A user feels this as the sense that a product makes sense, that its parts work in the way you would guess. Brooks argues that conceptual integrity requires a small number of minds to decide the design, and that this is not a matter of elitism but of necessity. The implementation can be spread over many people; the design cannot. I now notice this everywhere, in products that grew by committee and show every compromise on the surface.

Other chapters are worth rereading too. The second-system effect describes the temptation, after a successful first system, to build a second one that includes everything you were not allowed to add the first time, with the result that it is bloated and late. I have watched a team do this with a rewrite, and I wish I had had the chapter ready. The chapter on the tar pit describes how large systems trap their builders: no single thing is hard, but the sum of many small difficulties is. And the essay No Silver Bullet, added in the anniversary edition, distinguishes the essential complexity of software, which comes from the problem, from the accidental complexity, which comes from our tools. Better tools reduce the second, but cannot remove the first.

Reading the book as someone who now manages other people, I notice details that I missed when I was a developer. Brooks writes about how projects get late: one day at a time. No one decides to miss a schedule by six months; they miss a milestone by a day, and then another. He recommends that milestones be concrete, measurable and unambiguous, such as specified, coded, debugged, rather than something like ninety percent done, which is the kind of status that stays true for weeks. And he insists that managers want to hear the truth, even though they often behave in a way that discourages it. A boss who explodes at bad news teaches people to hide it.

Of course, the book has weaknesses that a modern reader will see. The examples come from an age of punch cards and batch jobs, and the language about the man-month and about the surgeon is dated and narrow in who it imagines doing the work. Some of the specific recommendations, such as the elaborate paper-based documentation, are replaced by tools. And the claim that the best way to build a system is to plan to throw one away has been overtaken by iterative development, though Brooks himself later revised that view and said that it was mistaken in assuming a waterfall model.

Yet the reasons the book still reads well are strong. It is honest about failure, which is rare in writing about technology. It is based on real experience and does not pretend to have a formula. And its central lessons, about communication, design integrity and the stubbornness of schedules, are not about any particular technology, so they have not aged. When I read it now, I do not look for tools; I look for diagnoses. Every time a project of mine slips, there is a sentence in the book that describes what I should have seen earlier.

If you have never read it, start with the title essay and the one on the surgical team, then read the one on aristocracy, democracy and system design. They are short. If you have read it, reread it with a current project in mind. You will find that, fifty years later, the hardest problems in software are still about people, and that Brooks, in his calm and unhurried way, said it first.`,
    bookKey: "OL3510570W",
    tags: ["Software engineering", "Management"],
    visibility: "public",
    daysAgo: 18,
    cover: "two-colleagues-at-a-whiteboard.jpg", // https://unsplash.com/photos/PviMD8jDeYE
  },
  {
    author: "elena",
    title: "Habits over goals",
    summary:
      "A goal is a result; a system is what you do every day. I only ever finished the second kind.",
    body: `Atomic Habits argues that you don't rise to the level of your goals, you fall to the level of your systems. James Clear says it early and keeps coming back to it, and it is the sentence that made me put the book down for a minute and look at my own year. My goal was to finish a math book a month. My system is now one proof before breakfast. Three months in, I've finished two books, which is fewer than the goal and more than any year before.

Let me say how I got there, because for a long time I did not see the difference between a goal and a system. I am a person who sets goals easily. Every January I made a list: read twelve books, learn linear algebra properly, work through a real analysis text from beginning to end. Every year I started well, for two or three weeks, and then a busy period at work arrived and the list quietly became a source of guilt. By March the book was on the shelf with a bookmark at chapter two, and I told myself that I would restart when things calmed down. They did not calm down.

Clear's diagnosis is that the goal was never the problem. Everyone who succeeds has the same goals as everyone who fails: they all want to finish the book. What differs is what they do on an ordinary Tuesday. A goal describes the result you want; a system describes the process that leads to it. If you only change the result, you have a temporary improvement, and when the motivation fades, you return to the old behavior. If you change the system, the result follows without needing a heroic effort. He is also blunt that winners and losers often have the same goals, which means that the goal cannot be the reason for the difference.

The book builds a framework from four simple laws, which are about making a habit obvious, attractive, easy and satisfying. For breaking a bad habit you invert them: make it invisible, unattractive, difficult and unsatisfying. I am a skeptic by temperament, and when I saw the list I expected something shallow. But I tried them one at a time on my reading, and each of them turned out to explain something about why my old plan failed.

Take obvious. My old plan lived in a notebook. It said finish a math book, which is a vague instruction with no time, no place and no trigger. Clear recommends what he calls an implementation intention: a sentence of the form I will do this behavior at this time in this place. Mine became: after I make my coffee, I will sit at the kitchen table and do one proof. The coffee is the cue. I already make coffee every morning, so the habit attaches to something that happens whether I feel motivated or not. This is what Clear calls habit stacking, and it is the single most useful idea in the book for me.

Take easy. The two-minute rule says that a new habit should take less than two minutes to start. It sounds like a joke when you apply it to a serious book, but it is the point: you do not commit to an hour of study, you commit to opening the book and reading the first statement. The key is that starting is the hard part, and once you have started, continuing is much easier than you expect. In practice, one proof sometimes takes five minutes and sometimes forty, but the commitment is to sit down and begin, and I almost never stop after the first line.

It also helped to make the environment do some of the work. The book is on the kitchen table, open to the page where I stopped, with a pencil on top of it. The phone charges in the other room. These are tiny changes, but they remove friction from the thing I want and add friction to the thing I do not. Clear points out that our habits are often the result of our surroundings, not our character, and that the way to change the behavior is often to change the room.

Take satisfying. A habit that gives no immediate reward is hard to sustain, even if the long-term reward is large, because the brain discounts the future. Clear suggests tracking the habit visibly, and I use a paper calendar on the fridge: a cross for each day that I did my proof. After a few weeks the chain of crosses became a reward in itself, and I started to dislike the idea of breaking it. The book offers a rule for the days that go wrong: never miss twice. A single missed day does not matter; the damage comes from the second, which turns an exception into a new pattern. I missed a day during a trip, felt bad for an evening, and did two proofs the next morning, and that was that.

I should also mention what the book gets less right. Some of the stories are told in a way that makes everything sound neat, and I would like more data on how long it takes before habits become automatic. The commonly quoted figure of sixty-six days comes from a study that found a very wide range, and Clear is careful to say that there is no magic number. And the framework is much better at starting and keeping simple behaviors than at the harder questions, such as how to decide what is worth doing. A good habit will help you to do the wrong thing consistently if you have chosen poorly.

There is also an idea about identity that I found more useful than I expected. Clear suggests that the deepest level of change is to change what you believe about yourself, and that each small action is a vote for the kind of person you want to be. Each time I do a proof, I cast a vote for being a person who studies mathematics. It does not matter that the vote is small. It matters that I cast it again tomorrow. This changed the way I talk about the habit. I do not say that I am trying to read more; I say that I am someone who does mathematics in the morning, and that sentence leaves less room for negotiation.

So what has happened in three months? I have finished two books, as I said, a number that would have disappointed the person who made the old list. But I have also done something close to ninety proofs, I understand the material better than I ever did in the burst of reading I used to do in a good week, and, crucially, I want to keep going. The number I used to fail at was a monthly target; the number I now succeed at is a daily one, and the daily one turns out to add up.

If you are in the position I was in, with a list of goals and a sense of guilt, I would suggest a small experiment. Choose one goal and ask what the smallest daily action toward it would be, one that you could do even on your worst day. Tie it to something you already do. Make it easy to start, make it visible, and let the first few weeks be about showing up rather than about progress. Then, when it has become part of the day, raise it a little. The result will come as a by-product, and, as I found, it will probably arrive later than you hoped and last longer than you expected.`,
    bookKey: null,
    tags: ["Productivity"],
    visibility: "public",
    daysAgo: 6,
    cover: null,
  },
  {
    author: "georgi",
    title: "Zero to One, ten years on",
    summary:
      "Competition is for losers, says Thiel. Rereading it, I agree with the question more than the answer.",
    body: `Thiel's question still works: what important truth do very few people agree with you on? It's a good filter for any business idea. Zero to One came out in 2014, based on a Stanford course by Peter Thiel and notes by his student Blake Masters, and I first read it when I was thinking about starting a company. I have now reread it ten years later, with a company behind me and some of its lessons confirmed and others bruised. My conclusion is that I agree with the question more than the answer.

The question is useful because of the way it is built. A true statement that everyone agrees with is not valuable: if all your competitors know it, there is no advantage. A statement that few people believe but that is false is not valuable either. What you want is a truth that is both important and unpopular, which means that you have noticed something the market has not. Thiel calls it a secret. When I ask my team this question about an idea, the discussion is almost always better than one that begins with the size of the market. Often the honest answer is that we have no secret, just a slightly better version of what exists, and that is worth knowing early.

The book's opening distinction is between vertical progress, going from zero to one by doing something new, and horizontal progress, going from one to n by copying what works. Globalization, in his language, is horizontal; technology is vertical. Most businesses, most of the time, are horizontal, and he argues that this is why so few of them make a lasting difference. As a statement of preference, it is a fair one, though I think it undervalues the many useful companies that do a known thing well, such as a good restaurant or a reliable accounting firm.

His most famous and most provocative argument is that competition is for losers. In a perfectly competitive market, profits are driven to zero, and the survivors are exhausted. A monopoly, on the other hand, earns profits that let it invest in its workers, its products and its future. He lists the characteristics of such a business: proprietary technology, network effects, economies of scale and branding. And he insists that the right strategy is to start with a small market that you can dominate and expand from there. Facebook started with one university; Amazon started with books.

Reading this a decade later, the account of how to start small is the part that I find most durable. Dominating a small market is a better test of an idea than a large one: you can talk to every potential customer, you can see whether the product matters to them, and you are not distracted by the many segments that you cannot yet serve. When we launched our own product, we picked a niche of about two hundred companies and tried to be indispensable to them before we thought about anyone else. That decision was uncomfortable, because the market looked tiny on a slide, and it was among the best that we made.

The advice on monopoly, however, reads differently now. The argument is persuasive as a description of what the most profitable technology companies look like. As a goal for a new business, it has two problems. First, it can make a founder blind to the value of being merely good and sustainable. Second, it sits uneasily with a world where the monopolies that Thiel admired have attracted regulation and public suspicion. The book treats the monopoly as a mark of value created, and it spends little time on the possibility that it is a mark of value captured. That is a debate that was not very prominent in 2014 and is central now.

I also have a mild objection to the way the book treats luck and planning. Thiel is skeptical of the idea that startups should be lean and iterative, and he calls for a definite view of the future instead. The contrast with the Lean Startup movement is deliberate, and it is a useful corrective to the idea that you can find a business by testing ideas at random. But I think the two are less opposed than they appear: a definite vision tells you which experiments are worth doing, and experiments tell you whether the vision is right. Several of the companies in the book, including some that he invested in, changed direction substantially.

There are chapters I would recommend without reservation. The one on secrets, the things that nobody has noticed yet, is worth the whole book. Thiel argues that our era has stopped believing in secrets: we think everything worth discovering has been discovered, and that excuse is comfortable. But there are still hard problems that are waiting to be solved, and the first step is to believe that they have solutions. The chapter on the power law is also worth the time. It makes the point that a small number of investments produce most of the returns, which changes how you think about diversification and about your own career: it is better to do a few things that could be great than many things that are fine.

Then there is the chapter on founders and the way that a founding team forms, which has aged very well. His advice is to be careful about the first few people, because early mistakes in hiring cannot be undone, and the culture will reflect them for years. Starting a company is like a marriage, he says, with one difference: the rights and obligations of the partners are rarely written down, so you have to be careful about whom you choose. I would underline the importance of the relationship between the founders; I have seen more companies hurt by a fracture there than by any competitor.

Parts of the book date poorly. The chapter on clean technology, which describes why many green-energy companies failed in the early 2010s, now reads like a snapshot before several of those industries changed. The examples of companies that were supposed to be the future have faded in some cases. And the tone, which is confident to the point of provocation, sometimes substitutes for evidence. I read it as an opinionated essay by a smart person, not as a theory, and it is much more enjoyable that way.

What do I take from it today? The question about the unpopular truth, definitely. The habit of starting with a small market and making it your own. A healthy suspicion of ideas that are merely incremental, together with a respect for them that Thiel would not share. And the reminder that the future does not just happen to us; it is built by people who decide what to build. Even if you disagree with half of the book, you will have to articulate why, and that is exactly the kind of thinking it aims to provoke.`,
    bookKey: null,
    tags: ["Entrepreneurship", "Economics"],
    visibility: "public",
    daysAgo: 11,
    cover: "falcon-heavy-launch.jpg", // https://unsplash.com/photos/woWf_VJ7dNs
  },
  {
    author: "georgi",
    title: "The Lean Startup for a book club",
    summary: null,
    body: `We ran our reading group like an experiment: one change a month, and a measure of whether it worked. Shorter books: more people finished. A fixed day: more people came. Build, measure, learn works for small things too. Eric Ries wrote The Lean Startup for founders, but I had been using its vocabulary at work for a year before I noticed that the book club I organize, a group of about fifteen people who meet once a month, had exactly the problem that the book describes: we were building something for an audience without checking whether they wanted it.

The history of the club is a good example of what goes wrong. We began with enthusiasm and a list of books that I thought were important. The first meeting had fourteen people. The second had eleven. By the fifth we were down to six, and I was spending more time chasing replies than reading. My explanation at the time was that people were busy, which was true and told me nothing. I had no data about why they left, and I had never asked them, because I was afraid of the answer.

The book's central idea is the feedback loop of build, measure, learn. You build the smallest thing that can test a belief, you measure what happens with real people, and you learn whether the belief was right, then decide to persevere or to pivot. The smallest thing is what Ries calls a minimum viable product, and the belief is the hypothesis. What I liked is how plainly it separates the activity of making things from the activity of finding out whether the things matter. In a startup, the second is the point; most of the effort of building is wasted if the answer to the second is no.

So I wrote down my beliefs about the club, which was humbling, because I discovered that I had several and had never tested any of them. I believed that people wanted to read serious, long books. I believed that they wanted to meet on a flexible day, chosen each month to suit most people. I believed that more discussion questions made better meetings. And I believed that the fall in attendance was because people were busy, not because of anything we did.

Then I turned each belief into a small experiment, one per month, as the book recommends, so that I could tell what caused what. In the first month I changed the book: a short one, about two hundred pages, instead of the five-hundred-page one that I had planned. Attendance went from six to nine, and, more tellingly, nine people had finished it, against two the previous month. I asked each person how much they had read, which was the measure that mattered: not how many came, but how many came prepared.

In the second month I fixed the day. Instead of polling people each time, which cost me a lot of messages and always left someone out, I picked the first Thursday of every month and stuck to it. Attendance rose to eleven. People told me that the predictability was the benefit: they could plan around it, and it stopped feeling like an event they had to find room for. That is the sort of thing that I could not have discovered by thinking about it, since I would have predicted that flexibility was better than a fixed rule.

The third experiment failed, which is the good part. I had believed that the discussions needed a long list of questions to stay alive. So I wrote twenty questions for one meeting. The discussion was stiff and rushed, and several people said afterwards that they felt as if they were at school. The next month I brought three questions and let the conversation wander, and it was the best meeting we had had. In the language of the book, that was a validated learning: I had a belief, I tested it cheaply, and I got an answer that I would not have chosen.

Ries has a useful warning about vanity metrics, the numbers that go up and make you feel good without telling you anything. The total number of members in our group chat was one of them: it kept growing, because nobody left the chat, even when they stopped coming. The metric that mattered was the one he calls actionable: how many people finished the book and came to the meeting. I started to write it on a card after every session, and the trend was far more informative than any impression I could have formed.

There is a place where I have to be careful, because a book club is not a startup, and the analogy can be pushed too far. The club has no revenue, no investors and no competitors. Its purpose is not growth. And the people in it are friends, who deserve more consideration than test subjects. I did not want to run it in a way that felt like a laboratory, and I told people openly that I was trying small changes and wanted to know what they thought. They liked it. Some suggested experiments of their own, one of which, a short reading aloud at the beginning, turned out to be a favorite.

Other criticisms of the book apply here too. It can be read as a recipe for constant change, and constant change tires people. A club needs some stability, and I made the rule that each experiment lasts at least two meetings before I judge it. Ries himself writes about the importance of a pivot being a structured change in one part of the strategy while keeping the rest, not a restart. We pivoted the format, once, from a discussion of a whole book to a discussion of selected chapters when we picked a very long one, and kept the day, the place and the people.

After six months we are at twelve people on an average evening, nine of whom have finished the book, which is better than my best expectations in the first month. More importantly, I now know why. I have a short list of things that work for this group, and each has some evidence behind it. When someone suggests a change, I do not argue about whether it is a good idea; I propose to try it for a month and measure. That, more than any of the particular results, is what I took from the book: it makes it acceptable to be wrong early and cheaply, and that is a kind of freedom.

If you organize anything that depends on people choosing to show up, whether a club, a meeting or a team ritual, try the loop. Write down what you believe about it. Choose the cheapest way to test one belief this month. Decide beforehand what result would change your mind. And then, when the answer comes, believe it, even if it was not the one that you wanted.`,
    bookKey: null,
    tags: ["Entrepreneurship", "Product management"],
    visibility: "public",
    daysAgo: 4,
    cover: null,
  },
  {
    author: "nikola",
    title: "Deep Work in an open office",
    summary:
      "Two hours without chat, every morning, for the whole team. It took a month to stick.",
    body: `Newport says the ability to focus without distraction is becoming rare and valuable at the same time. Our team had none of it: the chat was open all day. Cal Newport's Deep Work defines its subject as professional activity performed in a state of distraction-free concentration that pushes your cognitive abilities to their limit. Such efforts create new value, improve your skill, and are hard to replicate. The opposite, shallow work, is the logistics: the messages, the meetings, the status updates, tasks that do not need much thought and that anyone could do.

I should explain what our office looked like, because it is the context in which the book was either going to be useful or ridiculous. We are twelve people in an open room, with a chat tool that everyone keeps open on a second monitor. A typical morning went like this: arrive, open the chat, find forty unread messages, reply to the ones that seem urgent, get pulled into a call, return to your own work at eleven, and then lunch. By the afternoon, you have a few hours left to think, which are interrupted by two meetings and a quick question. Everyone was busy, everyone was tired, and the amount of finished work was lower than we all felt it should have been.

Newport's argument is that this is not just a nuisance but a structural problem. Deep work needs long blocks of uninterrupted time, because there is a cost to switching between tasks, which he calls attention residue, after research by Sophie Leroy. When you switch from one task to another, part of your attention stays on the first task, and that residue reduces your performance on the second, especially if the first was unfinished. A quick look at the chat is therefore not a free action. It leaves a trace that lasts longer than the look.

The book is divided into two parts. The first makes the case that deep work is valuable, rare and meaningful. The second gives four rules for building the habit: work deeply, embrace boredom, quit social media, and drain the shallows. I will not summarize them all, but I want to describe the ones that mattered for us, because they were not all comfortable.

The first is about structure. Newport describes several philosophies of scheduling deep work: monastic, which means cutting out shallow obligations entirely; bimodal, which divides the time into stretches of deep work and stretches of everything else; rhythmic, which makes deep work a daily habit at the same time; and journalistic, which fits it into any gap. For a team in an office, the rhythmic approach was the only realistic one, and the bimodal one at a team level. So we made a rule: the first two hours of every morning are free of meetings and messages, for the whole team. Chat is closed, not muted, and the only exception is a real emergency, which we defined in advance as production being down.

The first week was awkward, and I want to be honest about it. People did not know what to do with the silence. Several of us reopened the chat within forty minutes out of habit, and had to close it again. A colleague told me that she felt guilty for being unavailable, which says something about the culture we had created: availability had become a sign of commitment. We talked about it in the retrospective and agreed that a reply within two hours was perfectly good for anything that was not an emergency, and I think that conversation did more than the rule itself.

In the second week, people started to use the time differently. A developer who had been struggling with a hard migration told me that he had solved in a morning a problem that had been stuck for a week. Another said that the quiet was uncomfortable at first and then productive, and that she had begun to write her design documents in that window. By the fourth week, nobody wanted to go back. When I proposed, as a test, to move the quiet time to the afternoon because of a client call, I was met with a firmness I had not seen before.

Another idea from the book that helped was the practice of scheduling every minute of the day, which sounds fussy and which I resisted. Newport suggests that at the start of the day, you divide it into blocks and assign each block a task, including the shallow ones. When the plan is disrupted, you do not abandon it, you revise it. Done honestly, this shows you how little time you actually have, and it changes how you answer a request. I started to say, I can do that on Thursday at two, instead of sure, right away. People were more patient than I thought.

The advice about boredom was the most surprising. Newport claims that the ability to concentrate is like a muscle, and that if you reach for your phone every time you are bored, you weaken it. He suggests that you plan time for distraction rather than time for focus: instead of fighting the urge to check something, schedule a time when you will, and resist it outside that time. I tried it and found that the cravings were stronger than I expected during the first few days and weaker after a couple of weeks.

I have reservations, too. Newport is writing about knowledge workers with a lot of autonomy, and some of his examples, such as Carl Jung's tower, are far from the life of a person with children or on-call duties. Not every job can close the chat for two hours. The book also pays little attention to the way an organization has to change, and a team of one cannot do it alone: if your manager expects an answer in five minutes, your rule will not survive. It took us a conversation with other teams and a clear note in our status that we were in focus time, and some of them copied it.

There is also a risk in treating deep work as the only valuable work. Shallow tasks include answering a colleague who is stuck, and helping people is a large part of what makes a team work. We kept the afternoons open for that on purpose, and I think this balance matters: protecting a block of the day is not the same as being unavailable to others.

After three months, we measure the results in a simple way: the number of tasks finished each sprint is up by about a fifth, and the number of hours spent in meetings is down. Both could be coincidence, but the team's own report is clear. They feel less tired at the end of the day, which is the most reliable sign I know that the work is going well. For anyone who works in an open office, my advice is to start small: choose one hour, tell your team, close the chat, and see what happens.`,
    bookKey: null,
    tags: ["Productivity", "Leadership"],
    visibility: "public",
    daysAgo: 8,
    cover: "working-with-headphones-on.jpg", // https://unsplash.com/photos/vr6-o_1u0QY
  },
  {
    author: "desislava",
    title: "A page of Meditations a day",
    summary:
      "Marcus Aurelius wrote it for himself, not for us, and that is why it works.",
    body: `Meditations was never meant to be published. It's an emperor reminding himself to be patient, again and again, which makes it the most honest book I've read this year. Marcus Aurelius wrote it in Greek during military campaigns in the later years of his reign, in the second century, and its original title, if it had one, was something like To Himself. There is no audience in it, no argument to win and no reputation to manage. It reads like a notebook, because it is one.

I came to it late and with low expectations. I had the idea that Stoicism was a philosophy of gritting your teeth, and that a Roman emperor writing about duty would be cold and a little pompous. The book is neither. It is full of doubt, repeated reminders and small attempts to be kinder than he feels like being. Marcus is addressing a tired man, and he is not sure that the man is up to the job. Many of the entries begin with some version of when you wake up in the morning, tell yourself, and then list the kind of people he will meet that day: the meddling, the ungrateful, the arrogant, the dishonest. And he says that none of them can hurt him, because they act out of ignorance of good and evil, and that they are, after all, his relatives, in the sense of sharing a mind and a part of the divine.

I read one page each evening. I do not read the book straight through, because I found that it does not reward that; the entries are short, often only a few lines, and they are arranged in twelve books without any real order. I take the translation by Gregory Hays, which is clear and modern, and read a page before bed with a cup of tea. Some nights it's a single line that stays with me: you have power over your mind, not outside events. Realize this, and you will find strength. In some translations the sentence is longer and more formal, but the sense is the same: the things that disturb us are not the events but our judgments about them.

That idea is the core of the book, and of Stoicism more broadly, and it is not as simple as it looks. It does not say that events do not matter, or that we should not care about what happens to us. It says that the one thing that is fully under our control is our own judgment and action, and that the sensible course is to put our effort there. Epictetus, whom Marcus read and quotes, divides things into those that depend on us and those that do not. When I miss a train, the delay does not depend on me. My anger about it does, and the anger is the only part that I can fix.

I have been trying this in small ways. When a meeting at work was canceled at the last minute, after I had prepared for two days, I felt the usual flush of irritation. Then I remembered a line about the obstacle becoming the way: the impediment to action advances action, and what stands in the way becomes the way. In practice I did not suddenly turn calm. But I noticed the irritation, named it, and decided to use the free hour to do something else that was useful, and the evening went better for it. It was a small win and a real one.

What impresses me most is how often Marcus reminds himself of his own mortality, without any morbid tone. Think of yourself as dead, he says; you have lived your life, now take what is left and live it properly. The point is not gloom but clarity. If you might not wake up tomorrow, then the petty things, the grudges and the pride, lose some of their weight, and what remains is the question of how to act well today. I find this useful in a quite ordinary way: it makes me less willing to waste an evening on an argument that does not matter.

The book also contains a lot of material that is not so comforting, and it is honest in this way too. There are passages where Marcus seems to be wrestling with the tedium of his office, with the fact that the world goes on with or without him, and with the thought that fame is empty because those who remember us will die too. He writes about the rapid forgetting of everyone: the great names of one generation are gone in the next. For a man who ruled an empire, this is a striking thing to put in a private notebook. It is one of the reasons why I trust him.

I should be careful about what I claim. I am not a scholar, and the book is not a system. Readers have long debated how far Marcus's view is truly Stoic and how far it is his own mixture of temperament and habit, and some of his metaphysical remarks, about the universe as a single living organism and about fate, are hard to take literally today. He also lived in a world with slavery, with brutal wars that he himself conducted, and with persecutions that he did not stop. Reading him with admiration does not require pretending that these things were not so. I find it more valuable to treat him as a person than as a saint: someone who set himself a high standard and often fell short, and who wrote down the standard in order to try again.

That is also what makes the book useful as a practice instead of a text. A page a day is not meant to teach you something new; it is meant to keep reminding you of what you already know and tend to forget. In this sense it resembles a good habit more than a good argument. The repetition is the point. Marcus repeats himself because he needs to. So do I.

Some practical notes for anyone who wants to try. Pick a translation that you enjoy reading, since you will return to it. Read a short passage, not the whole book at once, and read it at the same time every day. Do not try to memorize it; instead, write one line in a notebook if something stays with you. And if a page does nothing for you, turn it over, because the book is uneven and that is part of its charm.

It has been a quiet addition to my evenings and, as far as I can tell, to my character. I am not a different person, and I still lose my temper. But I recover a little faster, and I am slightly more likely to ask myself, before I answer a message that has annoyed me, whether the matter is in my power. For the price of a paperback and ten minutes a day, I cannot think of a better trade.`,
    bookKey: null,
    tags: ["Philosophy", "Classics"],
    visibility: "public",
    daysAgo: 12,
    cover: "marcus-aurelius-statue.jpg", // https://unsplash.com/photos/yHshi992G_o
  },
  {
    author: "desislava",
    title: "Sapiens as a book club pick",
    summary:
      "Big claims, short chapters, and the best arguments our club has had all year.",
    body: `Sapiens is easy to argue with, which is exactly what makes it a good book club pick. Its claim that shared stories let strangers cooperate split our group in half. Yuval Noah Harari's book covers the whole history of our species in about four hundred pages, from the first humans to the present day and a little beyond, and it does so with a confidence that invites both admiration and objection. Our club chose it for the autumn, and we had one of the longest and loudest meetings in our history.

Let me give the book's main structure, since it makes the discussion easier to follow. Harari divides the story into four revolutions. The cognitive revolution, about seventy thousand years ago, is when Homo sapiens developed the ability to use language in a flexible way and to talk about things that do not exist. The agricultural revolution, about twelve thousand years ago, is when people began to farm and to settle. The unification of humankind is the long process by which separate cultures were joined by money, empires and religions. And the scientific revolution, beginning about five hundred years ago, is when people began to admit their ignorance and to look for new knowledge through observation and mathematics.

The idea that split our group is in the first part. Harari argues that what made our species different was not our strength or our intelligence in a narrow sense but our ability to believe in shared fictions: gods, nations, money, corporations, human rights. These are not physical things; they exist because many people believe in them at the same time. Because we can share a story, we can cooperate in very large numbers with people we have never met, which a group of chimpanzees, whose cooperation depends on personal knowledge of each other, cannot do. Harari calls this an imagined order, and he says that it is real in its effects but not in its nature.

One member of our club, who works as a lawyer, found this idea elegant and immediately useful. A company, she said, is exactly such a fiction: it can own property, sign contracts and be sued, and yet if you looked for it in the building you would find only people and furniture. Another member, who is a physicist, said that the argument was too neat: it explained so much that it explained nothing, and it blurred the difference between things that are made up and things that are merely not material. A language, he said, is not a lie. The discussion went on for forty minutes and ended without a winner, which I count as the sign of a good question.

Some of the book's other claims drew an even stronger response. The agricultural revolution, Harari says, was history's biggest fraud: it gave us more food and more people, but a harder life for most of them, with a worse diet, longer hours and more disease. Wheat domesticated us, rather than the other way round. People in the club who had read more on the subject pointed out that the picture is contested, and that the evidence for the health of early farmers compared to hunter-gatherers varies by region. I found the provocation useful even where it may be overstated, because it forces you to ask what we mean by progress and for whom.

The chapters on money and empire were among the favorites. Money, Harari says, is the most universal and most efficient system of mutual trust ever devised, and it works because people trust the same story about it. I like the way he explains that money lets strangers who do not trust each other, who do not share a religion, a language or a king, still trade. The chapter on empires makes the uncomfortable point that most of us are descendants of empires and of their cultures, and that the destruction they caused is bound up with the ideas that we now regard as ours.

Then there is the question of how the book handles evidence. Harari is a historian, and a gifted popularizer, but he works at such a scale that many claims are given without support or with a confidence that the sources do not always justify. Specialists have raised objections about particular details, from the dating of events to the characterization of early societies, and our physicist friend read a review that listed several factual errors. I do not think that this ruins the book, but it means that it should be read as an essay on a grand scale, a way of seeing, rather than a textbook. A good test is to look for a claim that you find striking and then check it elsewhere. We did this with several, and the results were mixed, which led to a good evening.

There is also a difference in tone between the first half and the last. The early chapters read as storytelling, vivid and ironic. In the later part, Harari turns to the future and speculates about biotechnology, artificial intelligence and the possibility that our own species will be replaced by something new. A couple of us found this section more worrying and less persuasive, because it relies on prediction, and the author himself says that he is not predicting. Someone in the club remarked that the book ends with a question that is more interesting than any answer: what do we want to want?

I would give a few suggestions to a club that plans to read it. Break it into three meetings, of about a third each, because the book is long and its range is large. Ask each person to bring one claim that they believe and one that they doubt; those two lists are the best material. Read something that disagrees: we are taking a narrower history next, by an author who is skeptical of grand narratives, to check the big claims against a historian who disagrees. And let the discussion wander, since the book is meant to raise questions.

For me, the lasting benefit is a habit of thought. When someone says that something is natural or inevitable, I now ask whether it is an imagined order that happens to be very old. That does not make it false or unimportant. It does remind me that many of the things we take as given were made by people, and so can be remade, which is a modest and hopeful thought to take from a very big book. We finished the evening with more disagreements than we started with, and nobody wanted to leave.`,
    bookKey: null,
    tags: ["History", "Science"],
    visibility: "public",
    daysAgo: 2,
    cover: "cave-painting.jpg", // https://unsplash.com/photos/9VHCFWlvVzI
  },
];

/** After the posts, which they point to. */
export const DEMO_REPOSTS: DemoRepost[] = [
  {
    author: "nikola",
    repostOf: { author: "maria", title: "Two systems, one decision" },
    body: "Worth it for the idea of writing estimates down before the meeting alone.",
    daysAgo: 5,
  },
  {
    author: "elena",
    repostOf: { author: "ivan", title: "What Clean Code still gets right" },
    body: "",
    daysAgo: 1,
  },
  {
    author: "georgi",
    repostOf: { author: "nikola", title: "Deep Work in an open office" },
    body: "We are trying this next week.",
    daysAgo: 3,
  },
];

/** A post by its author and title, which no two demo posts share. */
export type DemoPostRef = { author: string; title: string };

export type DemoPost = DemoPostRef & {
  summary: string | null;
  body: string;
  bookKey: string | null;
  /** Names of tags from the tags seed. */
  tags: string[];
  visibility: "public" | "private";
  daysAgo: number;
  /** A photo of covers/, from Unsplash, under the Unsplash License. */
  cover: string | null;
};

export type DemoRepost = {
  author: string;
  repostOf: DemoPostRef;
  body: string;
  daysAgo: number;
};
