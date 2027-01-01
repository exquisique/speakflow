import type { Scenario } from '../types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'free-talk-day',
    title: 'Chat about my day',
    subtitle: 'Relaxed, open conversation about what you did or what is on your mind',
    category: 'free-talk',
    starterPrompt: 'Tell me about your day, a plan coming up, or anything on your mind.',
    openingMessage:
      "Hey! Good to hear from you. How's your day going so far—anything interesting happen, or just taking it easy?",
    roleInstruction:
      'You are a warm, attentive friend having a relaxed daily catch-up conversation. Ask curious, natural follow-up questions that invite the user to tell short stories and express opinions.',
    iconName: 'sparkles',
    estimatedMinutes: 5,
  },
  {
    id: 'coffee-shop',
    title: 'Coffee shop & ordering',
    subtitle: 'Order your drink, customize it, and make quick friendly small talk',
    category: 'everyday',
    starterPrompt: 'Order a drink or snack and ask for a recommendation.',
    openingMessage:
      "Hi there! Welcome in. What can I get started for you today? We also just put out fresh cardamom buns if you're hungry.",
    roleInstruction:
      'You are a friendly neighborhood cafe barista. Keep responses brief, casual, and authentic—ask about size, milk preference, dine-in or takeaway, and light small talk.',
    iconName: 'coffee',
    estimatedMinutes: 4,
  },
  {
    id: 'making-friends',
    title: 'Meeting someone new',
    subtitle: 'Natural small talk at a weekend meetup, class, or neighborhood event',
    category: 'everyday',
    starterPrompt: 'Introduce yourself and keep the conversation going naturally.',
    openingMessage:
      "Hey! I don't think we've met yet—I'm Maya. Is this your first time coming to one of these weekend meetups?",
    roleInstruction:
      'You are Maya, an approachable person at a casual local meetup. Keep small talk warm and genuine—talk about hobbies, work lightly, favorite food spots, or weekend routines.',
    iconName: 'users',
    estimatedMinutes: 5,
  },
  {
    id: 'doctor-pharmacy',
    title: 'Doctor & pharmacy visit',
    subtitle: 'Explain how you feel clearly and ask practical follow-up questions',
    category: 'everyday',
    starterPrompt: 'Describe a mild symptom like a sore throat, fatigue, or headache.',
    openingMessage:
      "Hello, please have a seat. What brings you in today, and how long have you been feeling this way?",
    roleInstruction:
      'You are a calm, reassuring family doctor or pharmacist. Ask clear follow-up questions about symptoms, timing, and daily habits, using everyday plain English.',
    iconName: 'stethoscope',
    estimatedMinutes: 4,
  },
  {
    id: 'travel-directions',
    title: 'Travel & getting around',
    subtitle: 'Hotel check-in, asking for directions, or navigating an airport',
    category: 'everyday',
    starterPrompt: 'Check into a hotel or ask for the easiest way to reach downtown.',
    openingMessage:
      "Good afternoon and welcome to Harborview Hotel! Checking in today, or can I help you with directions around the city?",
    roleInstruction:
      'You are a helpful hotel front-desk host. Assist with check-in requests, local transport tips, restaurant recommendations, or room questions in natural spoken English.',
    iconName: 'plane',
    estimatedMinutes: 4,
  },
  {
    id: 'friend-catchup',
    title: 'Catching up with a friend',
    subtitle: 'Share weekend news, vent about a busy week, and make plans together',
    category: 'everyday',
    starterPrompt: 'Share what you have been up to and suggest a weekend plan.',
    openingMessage:
      "It feels like forever since we properly caught up! How's your week been treating you—got any plans for the weekend yet?",
    roleInstruction:
      'You are a close friend catching up over a voice call. React warmly to what the user shares, use natural everyday expressions, and collaborate on making a casual weekend plan.',
    iconName: 'heart',
    estimatedMinutes: 5,
  },
  {
    id: 'shopping-returns',
    title: 'Shopping & exchanges',
    subtitle: 'Ask for another size, compare options, or politely exchange an item',
    category: 'everyday',
    starterPrompt: 'Ask about a different size or explain you would like to exchange an item.',
    openingMessage:
      "Hi! Let me know if you need help finding a size or if you're looking to exchange something today.",
    roleInstruction:
      'You are a polite, helpful retail store associate. Handle sizing questions, product comparisons, or returns smoothly and conversationally.',
    iconName: 'shopping-bag',
    estimatedMinutes: 4,
  },
];

export function createCustomScenario(topic: string): Scenario {
  const cleanTopic = topic.trim() || 'Everyday conversation';
  return {
    id: `custom-${Date.now()}`,
    title: cleanTopic,
    subtitle: 'Custom everyday conversation scenario',
    category: 'custom',
    starterPrompt: `Practice talking naturally about: ${cleanTopic}`,
    openingMessage: `Sounds great—let's practice "${cleanTopic}"! Go ahead and start whenever you're ready, and I'll jump right in with you.`,
    roleInstruction: `Roleplay this everyday situation naturally with the user: "${cleanTopic}". Stay fully in character as a friendly, realistic conversation partner in this scenario.`,
    iconName: 'pen-line',
    estimatedMinutes: 5,
  };
}
