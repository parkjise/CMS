const dentalCommunityData = {
  notice: [
    {
      id: '1',
      title: '처음 내원하시는 분을 위한 예약·접수 안내',
      date: '2026-11-10',
      pinned: true,
      paragraphs: [
        '처음 방문하실 때에는 예약 시간보다 10분 정도 여유 있게 내원해 주세요. 신분증과 복용 중인 약에 관한 정보를 준비하시면 접수와 상담에 도움이 됩니다.',
        '현재 불편한 부분과 이전 치료 경험을 편하게 말씀해 주세요. 검사 후 필요한 진료와 예상되는 과정을 충분히 설명드립니다.',
      ],
    },
    {
      id: '2',
      title: '진료시간과 점심시간을 확인해 주세요',
      date: '2026-11-06',
      pinned: true,
      paragraphs: [
        '월·목요일은 09:30부터 20:30까지, 화·수·금요일은 09:30부터 18:30까지 진료합니다. 토요일 진료는 09:30부터 14:00까지입니다.',
        '점심시간은 13:00부터 14:00까지이며 일요일과 공휴일은 휴진입니다. 방문 전 예약 가능 시간을 대표전화로 확인해 주세요.',
      ],
    },
    {
      id: '3',
      title: '개인정보 보호와 온라인 상담 이용 안내',
      date: '2026-11-02',
      pinned: true,
      paragraphs: [
        '온라인 상담에는 문의에 필요한 내용만 남겨 주세요. 주민등록번호 등 민감한 개인정보는 입력하지 않도록 유의해 주세요.',
        '상담 내용만으로 진단이나 치료 계획을 확정하기는 어렵습니다. 정확한 안내는 내원 후 구강 상태를 확인하는 과정에서 이루어집니다.',
      ],
    },
    {
      id: '4',
      title: '예약 변경·취소는 미리 알려 주세요',
      date: '2026-10-28',
      pinned: false,
      paragraphs: [
        '내원 일정이 달라지셨다면 대표전화로 미리 연락해 주세요. 가능한 진료 시간을 확인해 예약 변경을 도와드립니다.',
        '다른 환자분의 진료 준비를 위해 예약 시간을 함께 지켜 주시면 감사하겠습니다.',
      ],
    },
    {
      id: '5',
      title: '구강검진 예약 전 준비사항 안내',
      date: '2026-10-21',
      pinned: false,
      paragraphs: [
        '최근 촬영한 영상이나 검사 자료가 있다면 내원 전 가져오실 수 있는지 문의해 주세요. 현재 복용 중인 약과 전신질환 여부도 알려 주시면 좋습니다.',
        '검진 시 궁금했던 점을 메모해 오시면 상담 과정에서 함께 확인할 수 있습니다.',
      ],
    },
    {
      id: '6',
      title: '치료 후 관리 안내문 제공 안내',
      date: '2026-10-14',
      pinned: false,
      paragraphs: [
        '치료 후에는 진료 내용에 맞는 생활 관리 방법과 주의사항을 안내해 드립니다. 안내문은 치료 종류와 구강 상태에 따라 달라질 수 있습니다.',
        '안내받은 내용 중 궁금한 점이 있거나 불편함이 지속된다면 병원으로 연락해 주세요.',
      ],
    },
    {
      id: '7',
      title: '임플란트 상담 예약 시 참고해 주세요',
      date: '2026-10-07',
      pinned: false,
      paragraphs: [
        '임플란트 상담은 현재 치아와 잇몸 상태를 확인하고 필요한 검사를 계획하는 과정입니다. 기존 치료와 복용 중인 약에 관한 정보를 함께 알려 주세요.',
        '치료 범위와 일정은 검사 결과에 따라 개별적으로 안내합니다.',
      ],
    },
    {
      id: '8',
      title: '보철물 관리 상담 및 점검 예약 안내',
      date: '2026-09-30',
      pinned: false,
      paragraphs: [
        '사용 중인 보철물이 불편하거나 씹는 느낌이 달라졌다면 점검 예약을 이용해 주세요. 변화가 시작된 시점과 불편한 상황을 말씀해 주시면 도움이 됩니다.',
        '보철물의 상태를 확인한 뒤 필요한 관리 방법을 안내드립니다.',
      ],
    },
    {
      id: '9',
      title: '주차 및 대중교통 이용 안내',
      date: '2026-09-23',
      pinned: false,
      paragraphs: [
        '대중교통으로 방문하실 때에는 진료시간·오시는 길 페이지의 위치 안내를 참고해 주세요.',
        '차량으로 방문하시는 분은 내원 전 대표전화로 주차 가능 여부와 이용 방법을 확인해 주세요.',
      ],
    },
    {
      id: '10',
      title: '스케일링 진료 예약 안내',
      date: '2026-09-16',
      pinned: false,
      paragraphs: [
        '구강 상태 점검과 스케일링을 원하시면 예약 시 함께 말씀해 주세요. 잇몸의 상태와 관리 이력에 따라 진료 내용이 달라질 수 있습니다.',
        '보험 적용 여부와 비용 등 궁금한 점은 접수 시 확인해 드립니다.',
      ],
    },
    {
      id: '11',
      title: '교정 상담, 평소 궁금했던 점을 함께 나눠요',
      date: '2026-09-09',
      pinned: false,
      paragraphs: [
        '치아 배열이나 씹는 기능에 관한 고민을 교정 상담에서 이야기해 주세요. 필요한 검사와 상담 시간을 예약 시 안내드립니다.',
        '치료 방법과 기간은 구강 상태를 확인한 뒤 개별적으로 설명드립니다.',
      ],
    },
    {
      id: '12',
      title: 'ALBA DENTAL 홈페이지 이용 안내',
      date: '2026-09-02',
      pinned: false,
      paragraphs: [
        '병원 소개부터 진료 안내, 의료진과 공간 이야기까지 홈페이지에서 만나보실 수 있습니다.',
        '온라인 예약 화면은 디자인 미리보기입니다. 실제 예약과 진료 일정 확인은 대표전화로 문의해 주세요.',
      ],
    },
  ],
  media: [
    {
      id: '1',
      category: '유튜브',
      title: '충분히 듣고, 함께 이해하는 첫 상담',
      date: '2026-11-09',
      image: 'care-consult.jpg',
      paragraphs: [
        '처음 만나는 진료실에서는 질문이 많아도 괜찮습니다. 불편함을 느낀 순간부터 바라는 변화까지, 상담은 일상의 이야기를 듣는 데서 시작합니다.',
        '검사 자료를 함께 살피며 현재 상태와 가능한 진료 방향을 설명합니다. 이해되지 않는 부분은 다시 묻고, 충분히 생각할 시간을 가져 보세요.',
      ],
    },
    {
      id: '2',
      category: '인스타그램',
      title: '매일의 칫솔질, 나에게 맞는 방법 찾기',
      date: '2026-11-05',
      image: 'care-tools.jpg',
      paragraphs: [
        '익숙한 관리 습관도 치아와 잇몸의 상태에 따라 점검이 필요할 수 있습니다. 매일 사용하는 칫솔과 관리 도구에 관한 고민을 진료실에서 나눠 보세요.',
        '정기적인 구강 상태 확인은 자신의 관리 방법을 돌아보는 기회입니다. 개인에게 적합한 관리 방법은 검진 후 안내받으실 수 있습니다.',
      ],
    },
    {
      id: '3',
      category: '인스타그램',
      title: '편안한 내원을 생각하며 준비한 공간',
      date: '2026-11-01',
      image: 'sub-cta.jpg',
      paragraphs: [
        '진료를 기다리는 잠깐의 시간에도 편안함이 머물기를 바랍니다. ALBA는 방문부터 귀가까지의 동선을 차분히 살피고 있습니다.',
        '대기 공간과 상담 공간, 진료실까지. 홈페이지의 치과 둘러보기에서 공간의 분위기를 미리 만나보세요.',
      ],
    },
    {
      id: '4',
      category: '유튜브',
      title: '디지털 검사 자료를 함께 보는 이유',
      date: '2026-10-27',
      image: 'equipment/ct.svg',
      paragraphs: [
        '검사 자료는 눈으로 확인하기 어려운 부분을 살피는 데 도움을 줍니다. 장비의 역할과 검사 목적을 함께 설명드리는 이유입니다.',
        '필요한 검사 항목은 구강 상태와 진료 목적에 따라 결정합니다. 촬영과 검사에 관한 궁금한 점은 의료진에게 질문해 주세요.',
      ],
    },
    {
      id: '5',
      category: '인스타그램',
      title: '치료가 끝난 뒤에도 이어지는 관리',
      date: '2026-10-22',
      image: 'sub-treatment.jpg',
      paragraphs: [
        '치료 이후의 생활도 진료 과정의 한 부분입니다. 안내받은 주의사항을 확인하고, 일상에서 느낀 변화를 다음 점검 때 이야기해 주세요.',
        '정기 점검 간격과 관리 방법은 치료 내용에 따라 달라집니다. 내 상태에 맞는 계획을 의료진과 함께 확인해 보세요.',
      ],
    },
    {
      id: '6',
      category: '유튜브',
      title: '미소에 관한 고민을 나누는 시간',
      date: '2026-10-17',
      image: 'care-cosmetic.jpg',
      paragraphs: [
        '말하고 웃을 때 신경 쓰이는 부분은 사람마다 다릅니다. 어떤 변화를 바라는지, 평소 어떤 순간에 불편했는지 충분히 이야기해 주세요.',
        '심미적인 고민과 함께 치아와 잇몸의 상태도 살핍니다. 필요한 진료 방향은 검사 후 함께 논의합니다.',
      ],
    },
    {
      id: '7',
      category: '인스타그램',
      title: '하루의 진료를 준비하는 마음',
      date: '2026-10-12',
      image: 'sub-clinic.jpg',
      paragraphs: [
        '차분한 진료를 위해 공간과 동선을 살피는 시간. 작은 준비가 편안한 내원 경험으로 이어지기를 바랍니다.',
        '진료 전 궁금한 점이 있다면 편하게 문의해 주세요. 방문 전 확인할 내용은 공지사항과 FAQ에서도 살펴보실 수 있습니다.',
      ],
    },
    {
      id: '8',
      category: '유튜브',
      title: '교정 상담 전에 정리하면 좋은 질문',
      date: '2026-10-06',
      image: 'care-smile.jpg',
      paragraphs: [
        '치아 배열, 씹는 느낌, 관리 방법처럼 평소 궁금했던 점을 적어 보세요. 상담 시간에 자신의 고민을 구체적으로 이야기하는 데 도움이 됩니다.',
        '검사 후 가능한 치료 방향과 생활 속 고려사항을 함께 안내합니다. 치료 계획은 개인의 구강 상태에 따라 달라집니다.',
      ],
    },
    {
      id: '9',
      category: '인스타그램',
      title: '의료진과 환자 사이, 설명의 시간',
      date: '2026-09-28',
      image: 'doctor.webp',
      paragraphs: [
        '현재 상태를 이해하고 다음 과정을 생각할 수 있도록, 진료 전후의 설명 시간을 소중하게 생각합니다.',
        '검사 목적부터 치료 후 관리까지, 낯선 내용을 쉬운 말로 나누며 충분히 질문할 수 있는 진료 경험을 준비합니다.',
      ],
    },
  ],
}

dentalCommunityData.review = [
  {
    id: '1',
    category: '임플란트',
    title: '처음 상담에서 궁금한 점을 차근차근 물어봤어요',
    image: 'reviews/implant.svg',
    date: '2026-11-10',
    paragraphs: [
      '임플란트 상담을 앞두고 검사와 진료 순서가 궁금했습니다. 상담에서 미리 적어 온 질문을 하나씩 이야기하는 경험을 담은 시안 예시입니다.',
      '현재 상태를 확인한 뒤 가능한 치료 방법과 관리 계획을 설명받는 흐름을 보여줍니다. 실제 환자의 후기나 치료 결과를 나타내는 내용은 아닙니다.',
    ],
  },
  {
    id: '2',
    category: '심미치료',
    title: '원하는 변화부터 이야기하는 상담이었어요',
    image: 'reviews/cosmetic.svg',
    date: '2026-11-09',
    paragraphs: [
      '평소 웃을 때 신경 쓰였던 부분과 바라는 변화를 상담에서 나누는 상황을 구성했습니다.',
      '색상과 모양에 관한 고민뿐 아니라 치아와 잇몸 상태도 함께 살펴보는 과정을 담은 가상의 진료 경험 예시입니다.',
    ],
  },
  {
    id: '3',
    category: '교정치료',
    title: '교정 전, 생활 속 궁금한 점을 정리했어요',
    image: 'reviews/ortho.svg',
    date: '2026-11-08',
    paragraphs: [
      '장치의 종류와 일상 속 관리 방법 등 교정 상담 전 정리할 수 있는 질문을 중심으로 구성한 예시입니다.',
      '검사 후 개인에게 가능한 치료 방향과 고려할 내용을 함께 확인하는 상황을 표현했습니다. 치료 기간이나 결과에 관한 실제 후기는 아닙니다.',
    ],
  },
  {
    id: '4',
    category: '일반진료',
    title: '작은 불편함도 편하게 이야기했어요',
    image: 'reviews/general.svg',
    date: '2026-11-07',
    paragraphs: [
      '평소 느꼈던 시린 증상과 양치 중 불편한 점을 검진에서 이야기하는 상황을 담았습니다.',
      '증상이 나타나는 순간과 관리 습관을 설명하고 필요한 검사를 안내받는 가상의 내원 경험입니다.',
    ],
  },
  {
    id: '5',
    category: '임플란트',
    title: '치료 이후의 관리까지 질문했어요',
    image: 'reviews/implant.svg',
    date: '2026-11-06',
    paragraphs: [
      '치료 과정뿐 아니라 이후의 관리 계획에 관한 질문도 나누는 상담 상황을 구성했습니다.',
      '구강 상태와 진료 내용에 맞는 점검 일정과 관리 방법을 확인하는 흐름을 보여주는 시안 예시입니다.',
    ],
  },
  {
    id: '6',
    category: '심미치료',
    title: '서두르지 않고 선택지를 살펴봤어요',
    image: 'reviews/cosmetic.svg',
    date: '2026-11-05',
    paragraphs: [
      '바라는 변화와 구강 상태를 함께 살피며 가능한 방향을 설명받는 과정을 담았습니다.',
      '상담 후 충분히 생각할 시간을 갖고 궁금한 내용을 다시 확인하는 상황을 구성한 가상의 예시입니다.',
    ],
  },
  {
    id: '7',
    category: '교정치료',
    title: '정기 점검에서 관리 방법을 다시 확인했어요',
    image: 'reviews/ortho.svg',
    date: '2026-11-04',
    paragraphs: [
      '교정 과정 중 정기 내원 시 평소 궁금했던 관리 방법을 다시 질문하는 상황을 구성했습니다.',
      '개인의 상태와 장치에 맞는 안내를 확인하는 진료 경험 예시이며 실제 환자의 치료 경과를 나타내지 않습니다.',
    ],
  },
  {
    id: '8',
    category: '일반진료',
    title: '검진을 계기로 관리 습관을 돌아봤어요',
    image: 'reviews/general.svg',
    date: '2026-11-03',
    paragraphs: [
      '평소 사용하는 칫솔과 관리 도구에 관한 궁금증을 검진에서 나누는 상황을 담았습니다.',
      '검사 결과와 생활 습관을 함께 살피며 나에게 맞는 관리 방법을 확인하는 가상의 진료 경험입니다.',
    ],
  },
]

document.addEventListener('includes:loaded', () => {
  const board = document.querySelector('[data-community-board]')
  if (board) {
    const items = [...board.querySelectorAll('[data-community-item]')]
    const search = board.querySelector('[data-community-search]')
    const input = search.querySelector('input')
    const filters = [...board.querySelectorAll('[data-community-filter]')]
    const pagination = board.querySelector('[data-community-pagination]')
    const size = Number(board.dataset.pageSize)
    let category = '전체'
    let page = 1
    const render = () => {
      const term = input.value.trim().toLocaleLowerCase()
      const matched = items.filter(
        (item) =>
          (category === '전체' || item.dataset.category === category) &&
          item.textContent.toLocaleLowerCase().includes(term)
      )
      const pages = Math.ceil(matched.length / size)
      page = Math.max(1, Math.min(page, pages || 1))
      items.forEach((item) => {
        item.hidden = true
      })
      matched.slice((page - 1) * size, page * size).forEach((item) => {
        item.hidden = false
      })
      board.querySelector('[data-community-count]').textContent = matched.length
      board.querySelector('[data-community-empty]').hidden = matched.length !== 0
      pagination.replaceChildren()
      pagination.hidden = pages < 2
      const addButton = (label, target, name, current = false) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'dental-pagination__page'
        button.textContent = label
        button.setAttribute('aria-label', name)
        if (current) button.setAttribute('aria-current', 'page')
        if (target < 1 || target > pages) button.disabled = true
        button.addEventListener('click', () => {
          page = target
          render()
          const header = document.querySelector('.dental-header').offsetHeight
          const nav = document.querySelector('.dental-sub-top-menu').offsetHeight
          window.scrollTo({
            top: board.getBoundingClientRect().top + window.scrollY - header - nav - 24,
            behavior: 'smooth',
          })
        })
        pagination.append(button)
      }
      if (pages > 1) {
        addButton('«', 1, '첫 페이지')
        addButton('‹', page - 1, '이전 페이지')
        for (let i = 1; i <= pages; i++) addButton(String(i), i, `${i}페이지`, i === page)
        addButton('›', page + 1, '다음 페이지')
        addButton('»', pages, '마지막 페이지')
      }
    }
    search.addEventListener('submit', (event) => {
      event.preventDefault()
      page = 1
      render()
    })
    input.addEventListener('input', () => {
      page = 1
      render()
    })
    filters.forEach((button) =>
      button.addEventListener('click', () => {
        category = button.dataset.communityFilter
        page = 1
        filters.forEach((filter) => filter.setAttribute('aria-pressed', String(filter === button)))
        render()
      })
    )
    render()
  }
  const post = document.querySelector('[data-community-post]')
  if (post) {
    const kind = post.dataset.communityPost
    const id = new URLSearchParams(window.location.search).get('id') || '1'
    const entry = dentalCommunityData[kind].find((item) => item.id === id)
    const content = post.querySelector('[data-post-content]')
    if (!entry) {
      post.querySelector('[data-post-title]').textContent = '게시물을 찾을 수 없습니다.'
      content.textContent = '목록에서 다른 게시물을 확인해 주세요.'
      return
    }
    document.title = `${entry.title} | ALBA DENTAL`
    post.querySelector('[data-post-title]').textContent = entry.title
    const date = post.querySelector('[data-post-date]')
    date.dateTime = entry.date
    date.textContent = entry.date.replaceAll('-', '. ')
    if (entry.image) {
      const image = document.createElement('img')
      image.src = `assets/images/${entry.image}`
      image.alt = entry.title
      image.className = 'dental-post__image'
      content.append(image)
    }
    entry.paragraphs.forEach((text) => {
      const p = document.createElement('p')
      p.textContent = text
      content.append(p)
    })
    const note = document.createElement('p')
    note.className = 'dental-community-note'
    note.textContent = '이 게시물은 디자인 시안을 위한 예시 콘텐츠입니다.'
    content.append(note)
  }
})
