// Traditional prayers in older English forms, with original reflections and
// private devotional adaptations. All content is local and read-only.
const step = (title, text) => ({title, text});
const cross = 'In the name of the Father, and of the Son, and of the Holy Ghost. Amen.';
const father = 'Our Father, who art in heaven, hallowed be thy name. Thy kingdom come. Thy will be done on earth as it is in heaven. Give us this day our daily bread, and forgive us our trespasses, as we forgive those who trespass against us. And lead us not into temptation, but deliver us from evil. Amen.';
const ave = 'Hail Mary, full of grace, the Lord is with thee. Blessed art thou amongst women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.';
const glory = 'Glory be to the Father, and to the Son, and to the Holy Ghost. As it was in the beginning, is now, and ever shall be, world without end. Amen.';
const creed = 'I believe in God, the Father almighty, Creator of heaven and earth, and in Jesus Christ, his only Son, our Lord, who was conceived by the Holy Ghost, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died, and was buried. He descended into hell. The third day he rose again from the dead. He ascended into heaven, sitteth at the right hand of God the Father almighty. From thence he shall come to judge the living and the dead.\n\nI believe in the Holy Ghost, the holy Catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.';
const salve = 'Hail, holy Queen, Mother of mercy, our life, our sweetness, and our hope! To thee do we cry, poor banished children of Eve. To thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious Advocate, thine eyes of mercy toward us, and after this our exile show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary!\n\nV. Pray for us, O holy Mother of God.\nR. That we may be made worthy of the promises of Christ.';
const collect = 'O God, whose only-begotten Son, by his life, death, and resurrection, hath purchased for us the rewards of eternal life, grant, we beseech thee, that meditating upon these mysteries of the most holy Rosary of the Blessed Virgin Mary, we may imitate what they contain and obtain what they promise. Through the same Christ our Lord. Amen.';
const beads = (n, title, prayer) => Array.from({length:n}, (_,i) => step(title+' · '+(i+1)+' of '+n, prayer));
const finish = () => step('Sign of the Cross',cross);
const groups = {
  Joyful:[
    ['The Annunciation','Luke 1, 26-38','Mary hears the angel and gives her consent. Lord, grant me the freedom to answer thee with my whole heart.'],
    ['The Visitation','Luke 1, 39-56','Mary hastens to Elizabeth. Let my joy in thee lead me to the door of someone who needs me.'],
    ['The Nativity','Luke 2, 1-20','The shepherds find a child lying in a manger. Give me eyes to recognize thee among the poor.'],
    ['The Presentation','Luke 2, 22-38','Simeon takes the child in his arms. Teach me to wait for thy promises with a faithful heart.'],
    ['The Finding in the Temple','Luke 2, 41-52','Mary and Joseph seek Jesus in sorrow. When I lose sight of thee, lead me back to thy Father’s house.']
  ],
  Luminous:[
    ['The Baptism in the Jordan','Matthew 3, 13-17','The beloved Son stands among those who have come for baptism. Keep me faithful to my baptismal promises.'],
    ['The Wedding at Cana','John 2, 1-11','Mary notices what the feast lacks. Help me attend quietly to the needs of those at my table.'],
    ['The Proclamation of the Kingdom','Mark 1, 14-20','The fishermen leave their nets at the call of Jesus. Show me what I must lay down to follow thee.'],
    ['The Transfiguration','Matthew 17, 1-9','On the mountain the disciples behold thy glory. Let the memory of thy light sustain me in darkness.'],
    ['The Institution of the Eucharist','Luke 22, 14-20','At supper Jesus gives himself to his friends. Kindle in me a deeper love for the Blessed Sacrament.']
  ],
  Sorrowful:[
    ['The Agony in the Garden','Matthew 26, 36-46','Jesus asks his friends to watch with him. Keep me awake beside those who are afraid.'],
    ['The Scourging at the Pillar','John 19, 1','Lord Jesus, thou didst endure the lash. Heal those who suffer cruelty and give me courage to defend them.'],
    ['The Crowning with Thorns','Matthew 27, 27-31','The soldiers mock their king. Forgive the times I have joined in humiliating another.'],
    ['The Carrying of the Cross','Luke 23, 26-32','Simon bears the cross behind Jesus. Help me take a share in a burden another cannot carry alone.'],
    ['The Crucifixion','John 19, 25-30','Mary stands by the cross. Draw me close to thy wounded side and teach me the cost of love.']
  ],
  Glorious:[
    ['The Resurrection','John 20, 1-18','At the sound of her name Mary Magdalene recognizes the risen Lord. Call me from sorrow into hope.'],
    ['The Ascension','Acts 1, 6-11','The disciples look toward heaven. Give me strength to bear witness to thee on earth.'],
    ['The Descent of the Holy Ghost','Acts 2, 1-13','People of many tongues hear the works of God. Holy Ghost, give me words my neighbor can understand.'],
    ['The Assumption','Luke 1, 46-55 · A canticle for meditation','Mary rejoices in God her Savior. May her heavenly joy renew my hope in the resurrection of the body.'],
    ['The Coronation of Mary','Revelation 12, 1 · An image for meditation','A crown of stars shines above the woman clothed with the sun. Queen of heaven, pray for us on our pilgrimage.']
  ]
};

function rosary(mysteries){
  return [
    step('At the crucifix',cross+'\n\n'+creed),step('Our Father',father),
    ...['Faith','Hope','Charity'].map(virtue=>step('Hail Mary · '+virtue,ave)),
    step('Glory Be',glory),
    ...mysteries.flatMap(([title,ref,meditation],i)=>[
      step('Decade '+(i+1)+' · '+title,ref+'\n\n'+meditation+'\n\n'+father),
      ...beads(10,title+' · Hail Mary',ave),step(title+' · Glory Be',glory)
    ]),
    step('Hail, Holy Queen',salve),step('Concluding prayer',collect+'\n\n'+cross)
  ];
}

// English devotional rendering for private use.
const mercy=[
  step('Sign of the Cross',cross),step('Our Father',father),step('Hail Mary',ave),step('Apostles’ Creed',creed),
  ...Array.from({length:5},(_,i)=>[
    step('Decade '+(i+1)+' · Large bead','Eternal Father, I offer thee the Body and Blood, Soul and Divinity of thy dearly beloved Son, our Lord Jesus Christ, in atonement for our sins and the sins of the whole world.'),
    ...beads(10,'Decade '+(i+1)+' · Small bead','For the sake of his sorrowful Passion, have mercy on us and on the whole world.')
  ]).flat(),
  ...beads(3,'Trisagion','Holy God, Holy Mighty One, Holy Immortal One, have mercy on us and on the whole world.'),
  finish()
];
const sorrows=[
  ['The prophecy of Simeon','Luke 2, 34-35','For parents who have received grievous news.'],
  ['The flight into Egypt','Matthew 2, 13-15','For families far from home who seek shelter.'],
  ['The loss of Jesus in Jerusalem','Luke 2, 41-50','For missing children and those who search for them.'],
  ['Mary meets Jesus on the way','Traditional meditation','For those who must watch a loved one suffer.'],
  ['Mary stands at the cross','John 19, 25-30','For the dying and those who keep vigil.'],
  ['Mary receives the body of Jesus','John 19, 38-40 · Meditation on the descent from the cross','For parents who mourn a child.'],
  ['Jesus is laid in the tomb','John 19, 41-42','For those who return from a burial to an empty house.']
];
const seven=[
  step('Our Lady of Sorrows',cross+'\n\nHoly Mother, let me accompany thee in grief. Keep me close to Jesus and attentive to the suffering of my neighbor. Amen.'),
  ...sorrows.flatMap(([title,ref,intention],i)=>[
    step('Sorrow '+(i+1)+' · '+title,ref+'\n\n'+intention+'\n\n'+father),
    ...beads(7,title+' · Hail Mary',ave)
  ]),
  ...beads(3,'In honor of the tears of Our Lady',ave),
  step('Closing prayer','Mother of sorrows, pray for us, that we may stand with thee beneath the cross and rejoice with thee in the victory of thy Son. Amen.\n\n'+cross)
];
const litany=[
  step('Litany for our neighbors','Lord, have mercy.\nChrist, have mercy.\nLord, have mercy.\nChrist, hear us.\nChrist, graciously hear us.'),
  step('The Holy Trinity',['God the Father of heaven','God the Son, Redeemer of the world','God the Holy Ghost','Holy Trinity, one God'].map(x=>x+', have mercy on us.').join('\n')),
  step('The communion of saints',['Holy Mary, Mother of God','Saint Joseph, guardian of the Holy Family','Saint John, beloved disciple','Saint Martin, who shared thy cloak','Saint Elizabeth, friend of the hungry','All ye saints of God'].map(x=>x+', pray for us.').join('\n')),
  ...[
    ['For our households','For children whose homes are troubled','For parents anxious about tomorrow','For the elderly who long for a familiar voice'],
    ['For the forgotten','For those who sleep in the streets','For prisoners without visitors','For strangers learning the language of a new country'],
    ['For those who labor','For those seeking honest work','For those denied their wages','For those who tend the sick through the night'],
    ['For peace','For the people we have wronged','For those we find hardest to forgive','For families divided by war'],
    ['For the Church','For our bishops, priests, and deacons','For those preparing to receive the sacraments','For Christians who suffer for the faith'],
    ['For the dying and departed','For those who die alone','For the souls of our benefactors','For the departed whom no one remembers']
  ].map(([title,...petitions])=>step(title,petitions.map(p=>p+',\nR. O Lord, hear our prayer.').join('\n\n'))),
  step('Lamb of God','Lamb of God, who takest away the sins of the world, spare us, O Lord.\nLamb of God, who takest away the sins of the world, graciously hear us, O Lord.\nLamb of God, who takest away the sins of the world, have mercy on us.'),
  step('Let us pray','Father of mercies, thy Son became our neighbor and bound up our wounds. Grant us the grace to see whom we have passed by, to draw near without fear, and to give generously of what thou hast entrusted to us. Through Christ our Lord. Amen.\n\n'+cross)
];
const stations=[
  ['Jesus is condemned to death','Pilate washes his hands while the innocent man stands before him. Lord, give me courage to speak when my silence would leave another defenseless.'],
  ['Jesus takes up his cross','The weight of the wood settles upon thy shoulders. Help me meet the duty I have long postponed, beginning today with one faithful act.'],
  ['Jesus falls the first time','The way has scarcely begun and already thou art on the ground. When I stumble, save me from despair and help me rise.'],
  ['Jesus meets his mother','Mary cannot take away the cross. She can give her Son the comfort of her presence. Teach me to stay beside those whose sorrow I cannot mend.'],
  ['Simon helps Jesus carry the cross','A man coming in from the country finds his day interrupted. May I recognize thee in the unexpected call upon my time.'],
  ['Veronica wipes the face of Jesus','Amid the crowd, one woman comes forward with a cloth. Let the forgotten and disfigured find in me a gentle welcome.'],
  ['Jesus falls the second time','The road is hard beneath thy knees. Give patience to those who must begin their work of healing again.'],
  ['Jesus meets the women of Jerusalem','Even now thou dost turn toward the women who weep. Let my tears bear fruit in repentance and care for the next generation.'],
  ['Jesus falls the third time','At the last ascent thy strength gives way. Be near to all who have come to the end of their strength, and send them help.'],
  ['Jesus is stripped of his garments','The soldiers take even the clothes thou hast worn. Guard the dignity of those whose poverty or shame has been exposed.'],
  ['Jesus is nailed to the cross','The hands that blessed children are fastened to the wood. Restrain my hands from harm and put them at the service of peace.'],
  ['Jesus dies on the cross','Keep silence for a moment.\n\nLord Jesus, into thy pierced hands I commend my life, my death, and all whom I love.'],
  ['Jesus is taken down from the cross','Friends receive the body of Jesus with reverence. Console those who care for the dead and those who mourn them.'],
  ['Jesus is laid in the tomb','The stone closes the entrance and the disciples must wait. Lord, keep faith alive in me through every long and silent night.']
];
const way=[
  step('Before the first station',cross+'\n\nLord Jesus Christ, I desire to follow thee on the way to Calvary. Grant me sorrow for my sins and love for those for whom thou hast given thy life. Amen.'),
  ...stations.map(([title,meditation],i)=>step((i+1)+' · '+title,'V. We adore thee, O Christ, and we bless thee.\nR. Because by thy holy cross thou hast redeemed the world.\n\n'+meditation+'\n\nLord Jesus crucified, have mercy on us.')),
  step('At the end of the way','Risen Lord, may the memory of thy Passion strengthen me to love my enemies, forgive injuries, and keep faith with the afflicted. Bring us at last to the joy of thy resurrection. Amen.\n\n'+father+'\n\n'+ave+'\n\n'+glory+'\n\n'+cross)
];
const contrition='O my God, I am heartily sorry for having offended thee, and I detest all my sins, because I dread the loss of heaven and the pains of hell, but most of all because they offend thee, my God, who art all good and deserving of all my love. I firmly resolve, with the help of thy grace, to confess my sins, to do penance, and to amend my life. Amen.';
const penance=[
  step('Prayer for light',cross+'\n\nCome, Holy Ghost. Give me an honest memory and a heart open to mercy. Help me see where I have sinned and how I may begin again. Amen.\n\nConsider your choices since your last confession. Pass over questions that do not apply. You need enter nothing here.'),
  ...[
    ['Love of God','Have I deliberately turned away from God, neglected prayer, or made wealth, success, or another person the measure of all my decisions?'],
    ['The holy name','Have I used God’s name to ridicule, threaten, or deceive? Have I sworn falsely or broken a promise solemnly made?'],
    ['The Lord’s Day','Have I deliberately missed Mass on Sundays or holy days without a serious reason or dispensation? Have I needlessly denied others time for worship and rest?'],
    ['Family and duty','Have I neglected my responsibilities toward parents, children, or others in my care? Have I abused a position of authority?'],
    ['Life and peace','Have I hurt anyone by violence, cruelty, recklessness, or contempt? Have I cherished revenge or failed to protect someone in danger when I could safely help?'],
    ['Fidelity and chastity','Have I betrayed my commitments, exploited another person, or disregarded the dignity and freedom of another in my conduct?'],
    ['Justice in possessions','Have I stolen, cheated, withheld wages, or damaged another’s goods? What can I restore?'],
    ['Truth and reputation','Have I lied, repeated a rumor, exposed another’s faults without cause, or allowed a false accusation to stand? How can I repair the harm?'],
    ['Purity of heart','Have I deliberately cultivated desires that treat others as objects or undermine fidelity? Unwanted thoughts are different from deliberate consent.'],
    ['Contentment and generosity','Have I resented another’s good fortune, let greed direct my choices, or ignored someone in genuine need?']
  ].map(([title,q],i)=>step((i+1)+' · '+title,q+'\n\nLord, have mercy on me and help me amend my life.')),
  step('Before confession','Recall the serious sins you remember after a reasonable examination, their kind, and how often they occurred as best you can. Bring uncertainties to the priest. Choose a concrete way to avoid a near occasion of sin or repair harm.'),
  step('With the priest','The sacrament is celebrated with a priest. You may begin, “Bless me, Father, for I have sinned.” Say how long it has been since your last confession, or tell him this is your first. Confess simply and honestly. Listen to his counsel and receive your penance. Ask for guidance at any point.'),
  step('Act of contrition',contrition),
  step('Absolution and thanksgiving','Listen to the priest’s prayer of absolution and respond “Amen.” Afterward, carry out your penance and make the restitution you owe.\n\nMerciful Father, I thank thee for welcoming me home. Strengthen my resolve, renew my love for my neighbor, and keep me close to thy Son. Amen.')
];
export const devotions=[
  {name:'The Holy Rosary',art:'bern.jpg',intro:'Choose a set of mysteries. Each decade opens with a Scripture reference, a meditation, and the Our Father.',options:Object.fromEntries(Object.entries(groups).map(([name,group])=>[name,rosary(group)]))},
  {name:'Litanies & Chaplets',art:'thom.jpg',intro:'Pray a chaplet bead by bead or offer a litany for your neighbors. These are private devotional renderings.',options:{'Divine Mercy':mercy,'Seven Sorrows':seven,'Litany for our neighbors':litany}},
  {name:'Stations of the Cross',art:'fran.jpg',intro:'Walk the fourteen traditional stations with a response and a short meditation at each stop.',options:{'Way of the Cross':way}},
  {name:'Sacrament of Penance',art:'jes.jpg',intro:'Prepare privately for confession with a priest. No answers are requested or saved.',options:{'Examination and confession':penance,'Act of contrition':[step('Act of contrition',contrition)]}}
];
