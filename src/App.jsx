import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, BarChart3, Calendar as CalendarIcon, Save } from 'lucide-react';

// 브라우저 로컬 저장에 사용할 키
const STORAGE_KEY = 'saenggibu-records-v1';

// 1. 생기부 작성 업무 데이터 정의
const TASKS = [
  { id: 't1', name: '진로(책무성)', total: 23, start: '2026-06-24', end: '2026-06-26', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  { id: 't2', name: '자율(1인1역)', total: 13, start: '2026-06-27', end: '2026-06-27', color: 'bg-green-100 text-green-800 border-green-200' },
  { id: 't3', name: '기변환(패션)', total: 14, start: '2026-06-29', end: '2026-06-29', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  { id: 't4', name: '기변환(광고)', total: 74, start: '2026-06-30', end: '2026-07-02', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 't5', name: '기변환(넛지)', total: 74, start: '2026-07-03', end: '2026-07-05', color: 'bg-pink-100 text-pink-800 border-pink-200' },
  { id: 't6', name: '지2(광물)', total: 46, start: '2026-07-07', end: '2026-07-11', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  { id: 't7', name: '동아리(교과)', total: 8, start: '2026-07-12', end: '2026-07-12', color: 'bg-orange-100 text-orange-800 border-orange-200' },
  { id: 't8', name: '지2(주제탐구)', total: 46, start: '2026-07-15', end: '2026-07-20', color: 'bg-teal-100 text-teal-800 border-teal-200' },
  { id: 't9', name: '동아리(실험)', total: 13, start: '2026-07-21', end: '2026-07-24', color: 'bg-red-100 text-red-800 border-red-200' },
];

// 로컬 날짜 문자열(YYYY-MM-DD) 변환 헬퍼 함수
const toLocalISODate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function App() {
  // 상태 관리: 입력된 실적 내역 (최초값은 브라우저 저장소에서 불러옴)
  const [records, setRecords] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      console.error('데이터 불러오기 오류:', e);
      return {};
    }
  });

  // 상태 관리: 현재 보고 있는 달력의 기준 날짜
  const [currentMonth, setCurrentMonth] = useState(new Date(2026, 5, 1)); // Month is 0-indexed (5 = June)

  // 저장 완료 표시용 상태
  const [justSaved, setJustSaved] = useState(false);
  const isFirstRender = useRef(true);

  // records가 바뀔 때마다 브라우저 저장소에 자동 저장
  useEffect(() => {
    // 최초 렌더링 시에는 저장 표시를 띄우지 않음
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      setJustSaved(true);
      const timer = setTimeout(() => setJustSaved(false), 1500);
      return () => clearTimeout(timer);
    } catch (e) {
      console.error('저장 오류:', e);
    }
  }, [records]);

  // 각 업무별, 날짜별 '기본 할당량'을 최초 1회 계산 (나머지는 앞쪽 날짜에 +1씩 배분)
  const baseTargets = useMemo(() => {
    const targets = {};
    TASKS.forEach(task => {
      targets[task.id] = {};
      const startD = new Date(task.start);
      const endD = new Date(task.end);
      const days = [];

      let current = new Date(startD);
      while (current <= endD) {
        days.push(toLocalISODate(current));
        current.setDate(current.getDate() + 1);
      }

      const base = Math.floor(task.total / days.length);
      let remainder = task.total % days.length;

      days.forEach(d => {
        targets[task.id][d] = base + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
      });
    });
    return targets;
  }, []);

  // 특정 날짜, 특정 업무의 '오늘의 목표량'을 계산 (미달성 롤오버 포함)
  const getTaskStatusForDate = (taskId, dateStr) => {
    const task = TASKS.find(t => t.id === taskId);
    const targetsForTask = baseTargets[taskId];

    // 1. 오늘까지 완료해야 하는 누적 '기본 목표량' 계산
    let cumulativeBase = 0;
    let isPastEnd = dateStr > task.end;

    if (dateStr < task.start) return null;

    for (const [d, target] of Object.entries(targetsForTask)) {
      if (d <= dateStr) cumulativeBase += target;
    }
    // 마감일이 지났다면, 누적 목표량은 전체 인원수
    if (isPastEnd) cumulativeBase = task.total;

    // 2. 어제까지 '실제로 완료한' 누적 인원수 계산
    let cumulativeCompletedYesterday = 0;
    for (const [d, dayRecords] of Object.entries(records)) {
      if (d < dateStr && dayRecords[taskId]) {
        cumulativeCompletedYesterday += dayRecords[taskId];
      }
    }

    const completedToday = records[dateStr]?.[taskId] || 0;
    // 3. 오늘의 실제 목표 = (오늘까지의 누적 기본 목표) - (어제까지의 누적 완료량)
    const effectiveTarget = Math.max(0, cumulativeBase - cumulativeCompletedYesterday);
    const totalCompletedSoFar = cumulativeCompletedYesterday + completedToday;

    // 해당 날짜에 업무를 달력에 표시할지 여부 결정
    // - 정해진 기간 내이거나 (isNativeRange)
    // - 기간이 지났는데 아직 다 못 끝내서 이월된 경우 (hasRollover)
    const isNativeRange = dateStr >= task.start && dateStr <= task.end;
    const hasRollover = isPastEnd && cumulativeCompletedYesterday < task.total;

    if (!isNativeRange && !hasRollover) return null;

    return {
      effectiveTarget,
      completedToday,
      totalCompletedSoFar,
      taskTotal: task.total,
      isOverdue: isPastEnd && effectiveTarget > 0
    };
  };

  // 실적 입력 핸들러
  const handleRecordChange = (dateStr, taskId, value) => {
    const num = parseInt(value, 10);
    const safeNum = isNaN(num) ? 0 : Math.max(0, num);

    setRecords(prev => ({
      ...prev,
      [dateStr]: {
        ...(prev[dateStr] || {}),
        [taskId]: safeNum
      }
    }));
  };

  // 목표량 원클릭 채우기 핸들러
  const fillTarget = (dateStr, taskId, targetAmount) => {
    handleRecordChange(dateStr, taskId, targetAmount);
  };

  // 달력 그리드 생성을 위한 날짜 배열 계산
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const start = new Date(firstDay);
    start.setDate(start.getDate() - start.getDay()); // 일요일부터 시작

    const end = new Date(lastDay);
    if (end.getDay() !== 6) {
      end.setDate(end.getDate() + (6 - end.getDay())); // 토요일로 끝
    }

    const days = [];
    let d = new Date(start);
    while (d <= end) {
      days.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    return days;
  }, [currentMonth]);

  // 이전 달/다음 달 이동
  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));

  // 전체 진행 상황 계산 (대시보드 용도)
  const overallProgress = useMemo(() => {
    return TASKS.map(task => {
      let totalCompleted = 0;
      for (const dayRecords of Object.values(records)) {
        if (dayRecords[task.id]) totalCompleted += dayRecords[task.id];
      }
      return {
        ...task,
        completed: totalCompleted,
        percentage: Math.min(100, Math.round((totalCompleted / task.total) * 100))
      };
    });
  }, [records]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row text-gray-800 font-sans">

      {/* 왼쪽 사이드바: 전체 진행률 대시보드 */}
      <aside className="w-full md:w-80 bg-white border-r border-gray-200 p-6 flex flex-col h-auto md:h-screen overflow-y-auto">
        <div className="flex items-center gap-2 mb-6">
          <BarChart3 className="text-blue-600 w-6 h-6" />
          <h1 className="text-xl font-bold text-gray-900">생기부 업무 현황</h1>
        </div>

        {/* 저장 상태 표시 */}
        <div className="mb-6 px-3 py-2 bg-gray-50 rounded-lg flex items-center justify-center gap-2 text-sm border border-gray-100 shadow-inner">
          <div className={`flex items-center gap-2 font-medium transition-colors ${justSaved ? 'text-blue-500' : 'text-green-600'}`}>
            <Save className={`w-4 h-4 ${justSaved ? 'animate-pulse' : ''}`} />
            {justSaved ? '저장 중...' : '이 브라우저에 자동 저장됨'}
          </div>
        </div>

        <div className="space-y-6">
          {overallProgress.map(task => (
            <div key={task.id} className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="font-semibold text-sm">{task.name}</span>
                <span className="text-xs text-gray-500 font-medium">
                  {task.completed} / {task.total}명 ({task.percentage}%)
                </span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-2.5 rounded-full transition-all duration-500 ease-out ${task.percentage === 100 ? 'bg-green-500' : 'bg-blue-500'}`}
                  style={{ width: `${task.percentage}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* 오른쪽 메인 콘텐츠: 달력 */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto">

        {/* 달력 헤더 (월 이동) */}
        <header className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6">
          <button onClick={prevMonth} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronLeft className="w-6 h-6 text-gray-600" />
          </button>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-gray-400" />
            {currentMonth.getFullYear()}년 {currentMonth.getMonth() + 1}월
          </h2>
          <button onClick={nextMonth} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronRight className="w-6 h-6 text-gray-600" />
          </button>
        </header>

        {/* 달력 요일 표시 */}
        <div className="grid grid-cols-7 gap-4 mb-2">
          {['일', '월', '화', '수', '목', '금', '토'].map((day, i) => (
            <div key={day} className={`text-center font-bold text-sm ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-gray-500'}`}>
              {day}
            </div>
          ))}
        </div>

        {/* 달력 그리드 */}
        <div className="grid grid-cols-7 gap-2 md:gap-4">
          {calendarDays.map((date) => {
            const dateStr = toLocalISODate(date);
            const isCurrentMonth = date.getMonth() === currentMonth.getMonth();
            const isToday = dateStr === toLocalISODate(new Date());

            // 이 날짜에 표시해야 할 업무들 찾기
            const dayTasks = TASKS.map(task => ({
              task,
              status: getTaskStatusForDate(task.id, dateStr)
            })).filter(item => item.status !== null);

            return (
              <div
                key={dateStr}
                className={`min-h-[140px] bg-white rounded-xl border p-2 flex flex-col transition-all hover:shadow-md
                  ${isCurrentMonth ? 'border-gray-200' : 'border-gray-100 bg-gray-50 opacity-60'}
                  ${isToday ? 'ring-2 ring-blue-400' : ''}
                `}
              >
                {/* 날짜 숫자 */}
                <div className={`text-right font-semibold mb-2 ${date.getDay() === 0 ? 'text-red-500' : date.getDay() === 6 ? 'text-blue-500' : 'text-gray-700'}`}>
                  {date.getDate()}
                </div>

                {/* 해당 날짜의 업무 목록 */}
                <div className="flex-1 flex flex-col gap-2 overflow-y-auto">
                  {dayTasks.map(({ task, status }) => {
                    const isDoneToday = status.effectiveTarget === 0 && status.completedToday >= (status.effectiveTarget + status.completedToday);

                    return (
                      <div key={task.id} className={`p-2 rounded-lg border text-sm flex flex-col gap-1.5 shadow-sm ${task.color} ${status.isOverdue ? 'ring-1 ring-red-400' : ''}`}>
                        <div className="flex justify-between items-start">
                          <span className="font-bold leading-tight truncate">{task.name}</span>
                          {status.isOverdue && <span className="text-[10px] bg-red-500 text-white px-1.5 rounded-sm font-bold">이월됨</span>}
                        </div>

                        <div className="flex items-center justify-between bg-white/60 p-1 rounded-md">
                          <span className="text-xs font-semibold">
                            🎯 목표: {status.effectiveTarget}명
                          </span>
                        </div>

                        <div className="flex items-center gap-1 mt-1">
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            className="w-full h-8 px-2 border rounded-md text-center font-bold bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                            value={status.completedToday || ''}
                            onChange={(e) => handleRecordChange(dateStr, task.id, e.target.value)}
                          />
                          {status.effectiveTarget > 0 && status.completedToday < status.effectiveTarget && (
                            <button
                              onClick={() => fillTarget(dateStr, task.id, status.effectiveTarget)}
                              className="h-8 px-2 bg-white border border-gray-300 rounded-md hover:bg-gray-100 transition-colors text-xs font-bold whitespace-nowrap text-gray-600"
                              title="오늘 목표량 원클릭 채우기"
                            >
                              채우기
                            </button>
                          )}
                          {isDoneToday && status.completedToday > 0 && (
                            <div className="h-8 w-8 flex items-center justify-center bg-green-100 rounded-md">
                              <CheckCircle2 className="w-5 h-5 text-green-600" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </main>

    </div>
  );
}
