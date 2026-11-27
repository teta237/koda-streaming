// Official high-resolution poster and backdrop covers repository
// Covers the most popular, demanded, and iconic movies, series, and animes across Netflix, Crunchyroll, Disney+, Prime Video, HBO Max, etc.

export interface MediaCover {
  poster: string;
  backdrop: string;
}

export const OFFICIAL_COVERS_MAP: Record<string, MediaCover> = {
  // Animes & Mangas
  'solo leveling': {
    poster: 'https://image.tmdb.org/t/p/w500/geCRueV3ElhRTr0xtJuPxJ8BGdM.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/jBup027g5yZlVkWG74d9y2yN4fJ.jpg'
  },
  'soloveling': {
    poster: 'https://image.tmdb.org/t/p/w500/geCRueV3ElhRTr0xtJuPxJ8BGdM.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/jBup027g5yZlVkWG74d9y2yN4fJ.jpg'
  },
  'sololeveling': {
    poster: 'https://image.tmdb.org/t/p/w500/geCRueV3ElhRTr0xtJuPxJ8BGdM.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/jBup027g5yZlVkWG74d9y2yN4fJ.jpg'
  },
  'solo leveling arise': {
    poster: 'https://image.tmdb.org/t/p/w500/geCRueV3ElhRTr0xtJuPxJ8BGdM.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/jBup027g5yZlVkWG74d9y2yN4fJ.jpg'
  },
  'dandadan': {
    poster: 'https://image.tmdb.org/t/p/w500/z6D9j6Wb4u6Zk1y0fE8rN8M6v6t.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/m99UeM6eR4Z0jS31eO3BvhXFp1o.jpg'
  },
  'kaiju no 8': {
    poster: 'https://image.tmdb.org/t/p/w500/d513RzF6G79pD74d5E4L0fWkY4P.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg'
  },
  'kaiju no. 8': {
    poster: 'https://image.tmdb.org/t/p/w500/d513RzF6G79pD74d5E4L0fWkY4P.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg'
  },
  'jujutsu kaisen': {
    poster: 'https://image.tmdb.org/t/p/w500/hD8pZSmv3P1y6y2b6d8pZSmv3P1.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/gmECkdDc7OhRWWOUukvpj4Qk5bM.jpg'
  },
  'demon slayer': {
    poster: 'https://image.tmdb.org/t/p/w500/xUfRZu2mi8jH69hmV1fGkvQoW2c.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/nTvM4mhqZlHIvUkI1gVnWumrSl7.jpg'
  },
  'kimetsu no yaiba': {
    poster: 'https://image.tmdb.org/t/p/w500/xUfRZu2mi8jH69hmV1fGkvQoW2c.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/nTvM4mhqZlHIvUkI1gVnWumrSl7.jpg'
  },
  'frieren': {
    poster: 'https://image.tmdb.org/t/p/w500/dqzenchTd7lp5zht7BdlqM7RBPd.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/3Ohyc6V9xR8P2B7uK0H2fM3G0wZ.jpg'
  },
  'chainsaw man': {
    poster: 'https://image.tmdb.org/t/p/w500/npdB6eFz4qt9CdFOEgEgRJRBCl.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/9fqn8WqK0zZ1g4L8H4W7Wv2X1Yq.jpg'
  },
  'bleach': {
    poster: 'https://image.tmdb.org/t/p/w500/2Eewgp7o5AU1xCjrXY2ezAw2Nqf.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/1UpSM4wJ1oM2Xp1H7P8Y3M4gQ5w.jpg'
  },
  'blue lock': {
    poster: 'https://image.tmdb.org/t/p/w500/1Xdd324Gj8wE9Mv6k2Qk0s8gQ1Z.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/8h5G0lP5uQ0jW3u4eO1pP8L1X1Z.jpg'
  },
  'spy x family': {
    poster: 'https://image.tmdb.org/t/p/w500/3r4LYFuXrg3G8fepysr4viSLWuo.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/8V1xp6WkY4M8P2xL1X0g1Z8q4P.jpg'
  },
  'one piece': {
    poster: 'https://image.tmdb.org/t/p/w500/cMD9Ygz11yjqkzbEiGUeh4mV56K.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/4HodYYKEIsGOdinkGi2Ucz6X9i0.jpg'
  },
  'attaque des titans': {
    poster: 'https://image.tmdb.org/t/p/w500/8C5wAEvz1s15cT8T2xN7tZ5hTf1.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/yR257vV5z02gT6147vV5z02gT6.jpg'
  },
  'attack on titan': {
    poster: 'https://image.tmdb.org/t/p/w500/8C5wAEvz1s15cT8T2xN7tZ5hTf1.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/yR257vV5z02gT6147vV5z02gT6.jpg'
  },
  'death note': {
    poster: 'https://image.tmdb.org/t/p/w500/iigTJJskR1PcjjBhW251Yq7pGfJ.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/8p2xL1X0g1Z8q4P3u4eO1pP8L1X.jpg'
  },
  'naruto': {
    poster: 'https://image.tmdb.org/t/p/w500/kV27gVZs4hxZ62S4hZk2u0s4gQ1.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/zW0v2vWq1Z8q4P3u4eO1pP8L1X1.jpg'
  },
  'naruto shippuden': {
    poster: 'https://image.tmdb.org/t/p/w500/kV27gVZs4hxZ62S4hZk2u0s4gQ1.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/zW0v2vWq1Z8q4P3u4eO1pP8L1X1.jpg'
  },
  'dragon ball': {
    poster: 'https://image.tmdb.org/t/p/w500/fPaZsmrN1l1Z2b6d8pZSmv3P1y6.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/2w5z02gT6147vV5z02gT6147vV5.jpg'
  },
  'dragon ball z': {
    poster: 'https://image.tmdb.org/t/p/w500/fPaZsmrN1l1Z2b6d8pZSmv3P1y6.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/2w5z02gT6147vV5z02gT6147vV5.jpg'
  },
  'hunter x hunter': {
    poster: 'https://image.tmdb.org/t/p/w500/ucmp9ur2k3sK87pY4F4e9x4r9M7.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/zZ0v2vWq1Z8q4P3u4eO1pP8L1X1.jpg'
  },
  'fullmetal alchemist': {
    poster: 'https://image.tmdb.org/t/p/w500/5ZFUEOULaVux51RTCcG9MzpkAhw.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/A5ZFUEOULaVux51RTCcG9MzpkAh.jpg'
  },

  // Series
  'stranger things': {
    poster: 'https://image.tmdb.org/t/p/w500/49WJfeN0moxb9IPfGn8AIqMGskD.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/56v2ox919qgHk29w9TqZt1k0nB0.jpg'
  },
  'house of the dragon': {
    poster: 'https://image.tmdb.org/t/p/w500/7QMsOTMUswlwxJP0rTTZfmz2tX2.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/etjA2nE0uhunio4Fj9vV2RIZ5R.jpg'
  },
  'the boys': {
    poster: 'https://image.tmdb.org/t/p/w500/2zmTngn1tYC1AvfnNDBpQI4Q12n.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/n6bUvigpRFqSwmPp1m2YADdbRBc.jpg'
  },
  'the last of us': {
    poster: 'https://image.tmdb.org/t/p/w500/uKvVjHNqB5VmOrdxqAt2V7JMrRI.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg'
  },
  'fallout': {
    poster: 'https://image.tmdb.org/t/p/w500/ansA5nL3k5j6q7y0eE8rN8M6v6t.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/mo11JzFwA4bFkH9O3aG4uL1W8m.jpg'
  },
  'shogun': {
    poster: 'https://image.tmdb.org/t/p/w500/7O4iVfOMQmdCSxhOg1WnzG1AgYT.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/yviPZ6Q1q8pY0lO4V3Y9i1Y0lO.jpg'
  },
  'shōgun': {
    poster: 'https://image.tmdb.org/t/p/w500/7O4iVfOMQmdCSxhOg1WnzG1AgYT.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/yviPZ6Q1q8pY0lO4V3Y9i1Y0lO.jpg'
  },
  'mercredi': {
    poster: 'https://image.tmdb.org/t/p/w500/9PFonB99qQxgBtq2aW9nmegw5f3.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/iHSwvRVsRyxpX7FE7GbviaDvgGZ.jpg'
  },
  'wednesday': {
    poster: 'https://image.tmdb.org/t/p/w500/9PFonB99qQxgBtq2aW9nmegw5f3.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/iHSwvRVsRyxpX7FE7GbviaDvgGZ.jpg'
  },
  'squid game': {
    poster: 'https://image.tmdb.org/t/p/w500/dDlGjY1nO1WnzG1AgYTY0fE8rN8.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/oaGvjB0DvdNDbdPtDcX0ag9Qgco.jpg'
  },
  'arcane': {
    poster: 'https://image.tmdb.org/t/p/w500/fqldf2t8ztc9aiwn397rWW2vTy9.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/rkB4LyZHo1NHXSTXY92vOn7bqe2.jpg'
  },
  'severance': {
    poster: 'https://image.tmdb.org/t/p/w500/p9n29jD6v7y0fE8rN8M6v6t7y0f.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/roYyPiQDytnk0mmx2uX8c06wR50.jpg'
  },
  'the penguin': {
    poster: 'https://image.tmdb.org/t/p/w500/vHk26UeK8lY0r8n8M6v6t7y0fE8.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/9lE99bE6YhU0wP1V8W9y1Y0lO4V.jpg'
  },
  'le pingouin': {
    poster: 'https://image.tmdb.org/t/p/w500/vHk26UeK8lY0r8n8M6v6t7y0fE8.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/9lE99bE6YhU0wP1V8W9y1Y0lO4V.jpg'
  },
  'peaky blinders': {
    poster: 'https://image.tmdb.org/t/p/w500/vUUqzWa2LnHIVqkaKVlVGkVcTTW.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/70Nx550c609zYQ0lO4V3Y9i1Y0l.jpg'
  },
  'game of thrones': {
    poster: 'https://image.tmdb.org/t/p/w500/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg'
  },
  'breaking bad': {
    poster: 'https://image.tmdb.org/t/p/w500/ggFHVNu6YYI5L9pCfOacjizRGt.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg'
  },

  // Films
  'deadpool & wolverine': {
    poster: 'https://image.tmdb.org/t/p/w500/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/yDHYTjA3R0jFYba16jBB1jv8vEU.jpg'
  },
  'deadpool and wolverine': {
    poster: 'https://image.tmdb.org/t/p/w500/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/yDHYTjA3R0jFYba16jBB1jv8vEU.jpg'
  },
  'dune 2': {
    poster: 'https://image.tmdb.org/t/p/w500/czembW0Rk1Ke7lCJGXBbOhFd58B.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg'
  },
  'dune deuxieme partie': {
    poster: 'https://image.tmdb.org/t/p/w500/czembW0Rk1Ke7lCJGXBbOhFd58B.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg'
  },
  'dune part two': {
    poster: 'https://image.tmdb.org/t/p/w500/czembW0Rk1Ke7lCJGXBbOhFd58B.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg'
  },
  'gladiator 2': {
    poster: 'https://image.tmdb.org/t/p/w500/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/euYIWhGvdaRhuHIAjBpFuUr3CUa.jpg'
  },
  'gladiator ii': {
    poster: 'https://image.tmdb.org/t/p/w500/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/euYIWhGvdaRhuHIAjBpFuUr3CUa.jpg'
  },
  'alien romulus': {
    poster: 'https://image.tmdb.org/t/p/w500/b33nnKl1GSFbao8l3urDDgo402F.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/9SSEUrSqhljBMzRe4aBTh17rUaC.jpg'
  },
  'vice-versa 2': {
    poster: 'https://image.tmdb.org/t/p/w500/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xg27NrXi7EgQx7AcQEv7igPVvum.jpg'
  },
  'vice versa 2': {
    poster: 'https://image.tmdb.org/t/p/w500/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xg27NrXi7EgQx7AcQEv7igPVvum.jpg'
  },
  'inside out 2': {
    poster: 'https://image.tmdb.org/t/p/w500/vpnVM9B6NMmQpWeZvzLvDESb2QY.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xg27NrXi7EgQx7AcQEv7igPVvum.jpg'
  },
  'oppenheimer': {
    poster: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/fm6KqXpk3M2HVveHwCrBSSBaO0V.jpg'
  },
  'interstellar': {
    poster: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xJHokMbljvjADYdit5fK5VQsXEG.jpg'
  },
  'inception': {
    poster: 'https://image.tmdb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/s3TBrRGB1iav7gFOCNx3H39MoRh.jpg'
  },
  'the dark knight': {
    poster: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/hkBaDkMWbLaf8B1rsqRSHqqY4mi.jpg'
  },
  'le chevalier noir': {
    poster: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/hkBaDkMWbLaf8B1rsqRSHqqY4mi.jpg'
  },
  'seigneur des anneaux': {
    poster: 'https://image.tmdb.org/t/p/w500/uexxBenchqPnl5jh417m1a938j5.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/2u7zbn8EudG6kLlBzUYqP8RyFU4.jpg'
  },
  'le retour du roi': {
    poster: 'https://image.tmdb.org/t/p/w500/uexxBenchqPnl5jh417m1a938j5.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/2u7zbn8EudG6kLlBzUYqP8RyFU4.jpg'
  },
  'matrix': {
    poster: 'https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/7u3fhRw1Ns24ZJvvtiqfqjA31vE.jpg'
  },
  'gladiator': {
    poster: 'https://image.tmdb.org/t/p/w500/ty8TGRuvJLPUmAR1H1nRIsgwvim.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/Ar70uU0qI7lAec72eBuhm8h893V.jpg'
  },
  // Horror & Épouvante titles
  'terrifier 3': {
    poster: 'https://image.tmdb.org/t/p/w500/63UkDbLugrT39pzg22wE9t9y6Gk.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/18TSJF1WLA4CkymvPGkpSX7Ipm8.jpg'
  },
  'terrifier 2': {
    poster: 'https://image.tmdb.org/t/p/w500/8gLhu8UFPtIL78v755yv8o27GgC.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/bQXAqRx2gGHA65k0WlQ15Q32fXm.jpg'
  },
  'terrifier': {
    poster: 'https://image.tmdb.org/t/p/w500/63UkDbLugrT39pzg22wE9t9y6Gk.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/18TSJF1WLA4CkymvPGkpSX7Ipm8.jpg'
  },
  'smile 2': {
    poster: 'https://image.tmdb.org/t/p/w500/aE85MnPIvj6v4293f0b4d4554.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/iR79ciqhtgeh9Isi15pGaqkKa0v.jpg'
  },
  'smile': {
    poster: 'https://image.tmdb.org/t/p/w500/a7rwbCcS3e69VWW78UuR4oJm6f2.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/olPXihyVilVoJ6R5TN57077Vz3p.jpg'
  },
  'the substance': {
    poster: 'https://image.tmdb.org/t/p/w500/lqoMzCcZY5yg5y2iM3PmbWvmxOb.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/9BBTo63ANSmAgSDg90lU6J36q0i.jpg'
  },
  'nosferatu': {
    poster: 'https://image.tmdb.org/t/p/w500/5qGIxdEO841C0tdY8YgTbmkj09z.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/4u2b6jHkK7o90n6tYp7m8iF9.jpg'
  },
  'heretic': {
    poster: 'https://image.tmdb.org/t/p/w500/5HJqj95DY9SkZQ5gY8g8b6M8k0.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/euYIWhGvdaRhuHIAjBpFuUr3CUa.jpg'
  },
  'longlegs': {
    poster: 'https://image.tmdb.org/t/p/w500/5aj8vVGFwGV2VJhw26cjSTV1tM4.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/7h6r9Wb4u6Zk1y0fE8rN8M6v6t.jpg'
  },
  'conjuring': {
    poster: 'https://image.tmdb.org/t/p/w500/wVYREutTvI2tmxr6ujrHT704wGF.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/xom8BRK7PfcJv9JCnx7s5hj0PX.jpg'
  },
  'conjuring 3': {
    poster: 'https://image.tmdb.org/t/p/w500/xbSuFiJbbBWCkyCCKIMfuZGh3Mm.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/qi6Edc1OPcyENecGmj8wre9zZh5.jpg'
  },
  'insidious': {
    poster: 'https://image.tmdb.org/t/p/w500/fa1bU28c0X8aY2wE9t9y6Gk78.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/8V1xp6WkY4M8P2xL1X0g1Z8q4P.jpg'
  },
  'saw x': {
    poster: 'https://image.tmdb.org/t/p/w500/b1xBGuzvQU9hQegIvmOWteurv0z.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/jP3FkQ0bFkH9O3aG4uL1W8m7y0.jpg'
  },
  'scream 6': {
    poster: 'https://image.tmdb.org/t/p/w500/wDWAA5Q10z44j4D6x3i4H04Zz45.jpg',
    backdrop: 'https://image.tmdb.org/t/p/original/5Y5bW28c0X8aY2wE9t9y6Gk789.jpg'
  }
};

export function findOfficialCover(title: string): MediaCover | null {
  if (!title) return null;
  const norm = title
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1. Direct match
  if (OFFICIAL_COVERS_MAP[norm]) {
    return OFFICIAL_COVERS_MAP[norm];
  }

  // 2. Substring match
  for (const [key, cover] of Object.entries(OFFICIAL_COVERS_MAP)) {
    if (norm.includes(key) || key.includes(norm)) {
      return cover;
    }
  }

  return null;
}
