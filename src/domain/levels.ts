import type { ItemId } from './items';

export type Who = 'granny' | 'farmer' | 'kid' | 'chef' | 'runner' | 'gym' | 'picky' | 'dad' | 'clown' | 'astro'
  | 'teacher' | 'pirate' | 'queen' | 'wizard' | 'penguin';

export type Wish = { top: ItemId; beside?: undefined } | { beside: [ItemId, ItemId]; top?: undefined };

export interface Level {
  who: Who;
  name: string;
  story: string;
  say: string;
  thanks: string;
  oops: string;
  cols: number;
  rows: number;
  items: ItemId[];
  bags?: 1 | 2;
  /** Most weight one bag can carry. */
  limit?: number;
  moves?: number;
  wish?: Wish;
}

/** Three shops of fifteen orders. After them, endless.ts makes new orders. */
export const PER_SHOP = 15;

// One customer per order. story: before packing. say: while packing. thanks / oops: after the lift.
// wish: { top: id } nothing above it, or { beside: [id, id] } the two must touch.
export const LEVELS: Level[] = [
  { who: 'granny', name: 'Granny Rose', story: 'My grandson turns six today! I am baking his cake, so please be gentle with the eggs.', say: 'Mind my eggs, dear!', thanks: 'Not one crack! Cake time!', oops: 'Oh dear, my cake!',
    cols: 3, rows: 2, items: ['eggs', 'milk', 'apples'] },
  { who: 'farmer', name: 'Farmer Bill', story: 'I grew this melon myself. It won first prize! Shame it squashes everything under it.', say: 'Careful, my melon is heavy!', thanks: 'Yeehaw! Neat as my barn!', oops: 'Well, that is a mess.',
    cols: 4, rows: 2, items: ['bread', 'can', 'melon', 'chips', 'can'] },
  { who: 'kid', name: 'Zoe', story: 'Mum gave me a list and I did it all by myself! Can I drink my juice on the way home?', say: 'My juice goes on top!', thanks: 'Slurp! Best shop ever!', oops: 'Aww, I am telling Mum!', wish: { top: 'juice' },
    cols: 3, rows: 3, items: ['juice', 'eggs', 'milk', 'apples', 'can'] },
  { who: 'chef', name: 'Chef Luca', story: 'Table nine wants cake in ten minutes! My cereal box is too tall, but you can turn it.', say: 'Tap the box to turn it!', thanks: 'Bellissimo! Table nine is saved!', oops: 'Mamma mia! My dessert!',
    cols: 3, rows: 3, items: ['cake', 'chips', 'melon', 'milk', 'cereal'] },
  { who: 'runner', name: 'Sam', story: 'That is my bus outside! The driver will only wait for seven moves. Quick, quick!', say: 'Hurry, my bus is here!', thanks: 'Made it! You are a legend!', oops: 'No! And there goes my bus!',
    cols: 4, rows: 3, moves: 7, items: ['eggs', 'juice', 'melon', 'bread', 'milk', 'apples'] },
  { who: 'gym', name: 'Big Max', story: 'I walk home with one bag in each hand. It is training! Both bags must weigh the same.', say: 'Same weight in each hand!', thanks: 'Perfect balance. Do you lift?', oops: 'Whoa! I lost my balance!',
    cols: 2, rows: 3, bags: 2, limit: 7, items: ['juice', 'melon', 'eggs', 'milk', 'can', 'bread'] },
  { who: 'picky', name: 'Ms. Pearl', story: 'Last week my apples tasted of soap. Never again! Put a sponge in between.', say: 'No soap on my food!', thanks: 'Hmm. Actually... wonderful!', oops: 'I want the manager!',
    cols: 4, rows: 2, items: ['eggs', 'sponge', 'soap', 'apples', 'sponge'] },
  { who: 'dad', name: 'Omar', story: 'Party at my house! Cake and juice stay together, so I can grab both. The soap is for later.', say: 'Keep cake and juice together!', thanks: 'You are invited to the party!', oops: 'The party is ruined!', wish: { beside: ['cake', 'juice'] },
    cols: 4, rows: 3, items: ['cake', 'soap', 'sponge', 'melon', 'sponge', 'juice'] },
  { who: 'clown', name: 'Bobo', story: 'The circus starts soon! My balloon pulls up, so it makes a bag lighter. No joke!', say: 'My balloon lifts the bag!', thanks: 'Ta-da! Free tickets for you!', oops: 'Honk! That was not the joke!',
    cols: 2, rows: 3, bags: 2, limit: 6, moves: 9, items: ['balloon', 'eggs', 'melon', 'can', 'milk', 'juice', 'chips'] },
  { who: 'astro', name: 'Captain Nova', story: 'My rocket leaves tonight and it has room for one bag. I drink my milk at take-off!', say: 'One bag, with milk on top!', thanks: '3, 2, 1... thank you, Earth!', oops: 'Houston, we have a problem!', wish: { top: 'milk' },
    cols: 4, rows: 4, items: ['cake', 'soap', 'melon', 'sponge', 'cereal', 'milk', 'can', 'sponge'] },
  { who: 'teacher', name: 'Miss Lily', story: 'School trip today! Thirty hungry children and one very small bus. Snacks, please!', say: 'Snacks for the whole class!', thanks: 'Gold star for you!', oops: 'Class, do not look!',
    cols: 4, rows: 3, items: ['chips', 'melon', 'juice', 'bread', 'chips', 'can', 'milk'] },
  { who: 'pirate', name: 'Captain Finn', story: 'Arr! Me ship sails with the tide. Ye get eight moves, then we be off!', say: 'Hurry, the tide is turning!', thanks: 'Yo ho ho! Welcome aboard!', oops: 'Arr! Swab that up!',
    cols: 4, rows: 3, moves: 8, items: ['cake', 'can', 'melon', 'juice', 'can', 'milk'] },
  { who: 'queen', name: 'Queen Bea', story: 'One is having a royal picnic. The cake and the apples must arrive side by side.', say: 'Cake beside the apples!', thanks: 'One is most pleased!', oops: 'One is NOT amused!',
    wish: { beside: ['cake', 'apples'] },
    cols: 4, rows: 3, items: ['eggs', 'melon', 'cake', 'can', 'apples', 'can'] },
  { who: 'wizard', name: 'Mervin', story: 'I have two balloons and two melons. Watch me make them weigh almost nothing!', say: 'Balloons make bags lighter!', thanks: 'Abracadabra! It worked!', oops: 'Oops. Wrong spell!',
    cols: 2, rows: 3, bags: 2, limit: 5, items: ['balloon', 'melon', 'eggs', 'can', 'melon', 'balloon', 'chips'] },
  { who: 'penguin', name: 'Pip', story: 'I am opening an ice cream shop next door! Pack my party food and I will show you around.', say: 'Party food for my shop!', thanks: 'Come and see my new shop!', oops: 'Brrr! That is not cool!',
    wish: { beside: ['cake', 'juice'] },
    cols: 4, rows: 4, items: ['cake', 'soap', 'eggs', 'sponge', 'melon', 'juice', 'sponge', 'milk'] },
  // ---- Ice cream shop ----
  { who: 'penguin', name: 'Pip', story: 'Welcome to my shop! Ice cream must touch an ice pack. If it does not, it melts!', say: 'Put the ice pack next to it!', thanks: 'Cool! You are a natural!', oops: 'Oh no, it is soup now!',
    cols: 3, rows: 2, items: ['cones', 'tub', 'ice'] },
  { who: 'kid', name: 'Zoe', story: 'Mum said one ice cream. But I have two hands, so that means two! And a lolly.', say: 'Keep them all cold!', thanks: 'Brain freeze! Worth it!', oops: 'It dripped on my shoes!',
    cols: 3, rows: 3, items: ['lolly', 'tub', 'chips', 'ice', 'tub'] },
  { who: 'granny', name: 'Granny Rose', story: 'My grandson loves ice cream, and I love hot coffee. Do not let those two touch!', say: 'Coffee is hot, dear!', thanks: 'Something for both of us!', oops: 'My coffee melted it!',
    cols: 3, rows: 3, items: ['coffee', 'tub', 'eggs', 'ice', 'tub'] },
  { who: 'chef', name: 'Chef Luca', story: 'Tonight I serve cake with ice cream. Table four is a food critic. I am sweating!', say: 'Cold ice cream, neat cake!', thanks: 'Five stars! We did it!', oops: 'One star... we are finished!',
    cols: 3, rows: 3, items: ['cake', 'tub', 'milk', 'ice', 'tub'] },
  { who: 'gym', name: 'Big Max', story: 'It is my cheat day! But training never stops. Same weight in each hand, please.', say: 'Same weight in each hand!', thanks: 'Strong arms, happy tummy!', oops: 'Whoa! Dropped my dessert!',
    cols: 2, rows: 3, bags: 2, limit: 5, items: ['tub', 'lolly', 'ice', 'ice', 'lolly', 'tub'] },
  { who: 'runner', name: 'Sam', story: 'It is so hot outside, and the bus is early! Seven moves, before I melt too!', say: 'Quick, before it melts!', thanks: 'Coolest seat on the bus!', oops: 'Gone! The bus and the lolly!',
    cols: 4, rows: 3, moves: 7, items: ['lolly', 'bread', 'ice', 'can', 'tub'] },
  { who: 'teacher', name: 'Miss Lily', story: 'Everyone passed the maths test! I promised lollies. I did not count the price.', say: 'Lollies for my class!', thanks: 'Best teacher ever, they said!', oops: 'Thirty sad faces. Thirty!',
    cols: 4, rows: 3, items: ['lolly', 'cones', 'ice', 'juice', 'ice', 'lolly'] },
  { who: 'farmer', name: 'Farmer Bill', story: 'I made melon ice cream! Now I need a melon beside my tub to show folks what is in it.', say: 'Heavy melon, cold tub!', thanks: 'Prettier than a prize pig!', oops: 'Back to plain old melons...',
    wish: { beside: ['melon', 'tub'] },
    cols: 4, rows: 3, items: ['melon', 'milk', 'tub', 'ice', 'lolly', 'cones'] },
  { who: 'picky', name: 'Ms. Pearl', story: 'Two coffees, very hot. One ice cream, very cold. If they touch, I will write a review.', say: 'Hot and cold stay apart!', thanks: 'I suppose... five stars.', oops: 'I am writing that review!',
    cols: 4, rows: 2, items: ['coffee', 'cones', 'tub', 'coffee', 'ice', 'chips'] },
  { who: 'dad', name: 'Omar', story: 'Party number two! My little one wants ice cream right beside the cake.', say: 'Ice cream beside the cake!', thanks: 'Loudest party ever. Thank you!', oops: 'The candles are swimming!',
    wish: { beside: ['cake', 'tub'] },
    cols: 4, rows: 3, items: ['cake', 'tub', 'coffee', 'lolly', 'ice', 'juice'] },
  { who: 'pirate', name: 'Captain Finn', story: 'Me crew has never seen ice cream. They think it be treasure! Eight moves, matey!', say: 'Treasure must stay cold!', thanks: 'The crew is singing about ye!', oops: 'The treasure be a puddle!',
    cols: 4, rows: 3, moves: 8, items: ['tub', 'melon', 'ice', 'can', 'tub', 'lolly'] },
  { who: 'clown', name: 'Bobo', story: 'I juggle ice creams! Well, I drop ice creams. My balloon will help you today.', say: 'Balloon up, ice cream cold!', thanks: 'I only dropped one! Honk!', oops: 'Splat! My best trick yet!',
    cols: 2, rows: 3, bags: 2, limit: 6, items: ['melon', 'tub', 'balloon', 'ice', 'tub', 'ice', 'cones'] },
  { who: 'queen', name: 'Queen Bea', story: 'One wishes to eat the ice cream in the royal car. Keep it on top, where one can reach.', say: 'The ice cream goes on top!', thanks: 'You may bow. Splendid!', oops: 'It is on the royal carpet!',
    wish: { top: 'tub' },
    cols: 4, rows: 3, items: ['tub', 'coffee', 'cake', 'ice', 'lolly', 'milk'] },
  { who: 'wizard', name: 'Mervin', story: 'I tried a snow spell. Now I own a lot of ice cream and two very hot coffees. Help!', say: 'Hot and cold do not mix!', thanks: 'Magical! Truly magical!', oops: 'Poof! It is all milkshake!',
    cols: 4, rows: 3, items: ['coffee', 'tub', 'lolly', 'ice', 'coffee', 'cake', 'tub', 'ice'] },
  { who: 'astro', name: 'Captain Nova', story: 'No one has ever eaten ice cream on the Moon. One bag, eleven moves, then lift-off!', say: 'First ice cream in space!', thanks: 'One small lick for me...', oops: 'Mission control, we have drips!',
    cols: 4, rows: 4, moves: 11, items: ['cake', 'tub', 'lolly', 'melon', 'coffee', 'ice', 'tub', 'milk'] },
  // ---- Toy shop ----
  { who: 'wizard', name: 'Mervin', story: 'Welcome to my toy shop! These eggs are magic. Lift the bag and a dinosaur pops up, so leave space above!', say: 'Leave an empty space above it!', thanks: 'Rawr! It likes you!', oops: 'No room! Poor little dino!',
    cols: 3, rows: 2, items: ['dino', 'gift', 'blocks'] },
  { who: 'kid', name: 'Zoe', story: 'I saved my pocket money for one whole year. I am getting a dinosaur AND a teddy!', say: 'My dino needs room to grow!', thanks: 'I will call him Biscuit!', oops: 'He is squashed! Fix him!',
    cols: 3, rows: 3, items: ['teddy', 'dino', 'blocks', 'ball'] },
  { who: 'granny', name: 'Granny Rose', story: 'My grandson wants a drum. His poor parents! And two dinosaurs, one for me.', say: 'Room for both dinos, dear!', thanks: 'Mine is called Gerald!', oops: 'Gerald! Are you all right?',
    cols: 3, rows: 3, items: ['drum', 'dino', 'teddy', 'dino'] },
  { who: 'runner', name: 'Sam', story: 'My niece has a party at the end of the bus line. You know the rules. Six moves!', say: 'Six moves! Go, go, go!', thanks: 'Best uncle on the whole bus!', oops: 'The bus left with my hat!',
    cols: 3, rows: 3, moves: 6, items: ['robot', 'ball', 'dino', 'gift', 'blocks'] },
  { who: 'teacher', name: 'Miss Lily', story: 'The class pet ran away. Three dinosaurs should cheer them up. What could go wrong?', say: 'Three dinos, three spaces!', thanks: 'They ate the homework!', oops: 'Even the dinos are crying!',
    cols: 4, rows: 3, items: ['dino', 'drum', 'dino', 'blocks', 'dino'] },
  { who: 'gym', name: 'Big Max', story: 'I train with toy robots now. Do not laugh! Same weight in each hand.', say: 'Same weight in each hand!', thanks: 'Rawr! Even my dinos lift!', oops: 'Dino down! Dino down!',
    cols: 2, rows: 3, bags: 2, limit: 7, items: ['robot', 'gift', 'dino', 'blocks', 'dino', 'gift'] },
  { who: 'queen', name: 'Queen Bea', story: 'The royal teddy is afraid of the dark. Put the glowing snow globe beside him.', say: 'Globe beside the teddy!', thanks: 'Sir Fluffy sends his thanks.', oops: 'Sir Fluffy is most upset!',
    wish: { beside: ['teddy', 'globe'] },
    cols: 4, rows: 3, items: ['globe', 'blocks', 'dino', 'teddy', 'drum'] },
  { who: 'farmer', name: 'Farmer Bill', story: 'A fox keeps scaring my hens. I reckon two dinosaurs will scare that fox!', say: 'Let those dinos stand up!', thanks: 'That fox moved to the city!', oops: 'Even the hens are laughing.',
    cols: 4, rows: 3, items: ['robot', 'dino', 'ball', 'blocks', 'dino', 'ball'] },
  { who: 'pirate', name: 'Captain Finn', story: 'Me parrot is lonely. A dino be a fine friend! Eight moves, says the parrot.', say: 'Eight moves! Squawk!', thanks: 'The parrot approves! Squawk!', oops: 'The parrot said a bad word!',
    cols: 4, rows: 3, moves: 8, items: ['globe', 'drum', 'dino', 'robot', 'gift', 'teddy'] },
  { who: 'picky', name: 'Ms. Pearl', story: 'A gift for my sister. The robot must stand beside the teddy. They are in love.', say: 'Robot beside the teddy!', thanks: 'I am not crying. You are!', oops: 'You broke up a couple!',
    wish: { beside: ['teddy', 'robot'] },
    cols: 4, rows: 3, items: ['teddy', 'dino', 'globe', 'robot', 'blocks'] },
  { who: 'clown', name: 'Bobo', story: 'New circus act: dinosaurs and a drum! My balloon will carry the heavy part.', say: 'Boom! Boom! Rawr!', thanks: 'The crowd went wild!', oops: 'The dino wants more pay!',
    cols: 2, rows: 3, bags: 2, limit: 7, items: ['drum', 'balloon', 'robot', 'dino', 'blocks', 'ball'] },
  { who: 'chef', name: 'Chef Luca', story: 'It is my birthday! I baked my own cake. Now I buy my own presents. Do not be sad!', say: 'Nothing heavy on my cake!', thanks: 'You remembered! I am happy!', oops: 'Even my own cake...',
    cols: 4, rows: 3, items: ['cake', 'dino', 'drum', 'teddy', 'blocks'] },
  { who: 'dad', name: 'Omar', story: 'Party number three! The gift goes on top, so my little one sees it first.', say: 'The gift goes on top!', thanks: 'You should have seen that smile!', oops: 'Surprise... it is flat.',
    wish: { top: 'gift' },
    cols: 4, rows: 4, items: ['gift', 'dino', 'robot', 'drum', 'dino', 'teddy', 'blocks'] },
  { who: 'penguin', name: 'Pip', story: 'I need toys for my ice cream shop! Remember the ice pack. My dino hates coffee too.', say: 'Cold tub, tall dino!', thanks: 'Dino is my best worker now!', oops: 'Double disaster! Brrr!',
    cols: 4, rows: 3, items: ['tub', 'dino', 'coffee', 'blocks', 'ice', 'teddy'] },
  { who: 'astro', name: 'Captain Nova', story: 'I am going to Mars for a year. Toys, ice cream and dinosaurs. All the important things!', say: 'Everything, in one bag!', thanks: 'You packed for Mars! Hero!', oops: 'Mars will have to wait!',
    cols: 4, rows: 4, items: ['globe', 'dino', 'tub', 'robot', 'ice', 'blocks', 'dino', 'teddy'] }
];
