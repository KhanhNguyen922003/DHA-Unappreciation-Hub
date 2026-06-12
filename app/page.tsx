"use client";

import { useEffect, useState, type FormEvent, useMemo, useRef } from "react";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  query,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/config/firebase";
import { Inter, Dancing_Script } from "next/font/google";
import {
  PenSquare,
  X,
  ArrowUp,
  ArrowDown,
  Filter,
  HelpCircle,
  CheckCircle2,
  Search,
  ChevronDown,
} from "lucide-react";
import { EMPLOYEES } from "./helper";

// Khởi tạo font chữ chuyên dụng
const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
});
const dancingScript = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
});

type CardType = "khen" | "gopy";
type FeedbackTag = "Workflow" | "Process" | "Meeting" | "Culture" | "Tooling";

interface FeedbackCard {
  id: string;
  to_user_id: string;
  to_user_name: string;
  to_user_dept: string;
  title?: string;
  content: string;
  type: CardType;
  tag: FeedbackTag;
  votes: number;
  anonymous_sender_code: string;
  timestamp: Timestamp | null;
}

interface UserColumn {
  userId: string;
  userName: string;
  userDept: string;
  cards: FeedbackCard[];
}

const AVAILABLE_TAGS: FeedbackTag[] = [
  "Workflow",
  "Process",
  "Meeting",
  "Culture",
  "Tooling",
];

export default function KanbanBoard() {
  const [cards, setCards] = useState<FeedbackCard[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter States
  const [selectedTagFilter, setSelectedTagFilter] = useState<
    FeedbackTag | "All"
  >("All");

  // Form State
  const [toUser, setToUser] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [cardType, setCardType] = useState<CardType>("khen");
  const [selectedTag, setSelectedTag] = useState<FeedbackTag>("Workflow");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State quản lý mã số ẩn danh cố định cho mỗi phiên mở Modal
  const [currentAnonCode, setCurrentAnonCode] = useState("");

  // Custom Dropdown Search State
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Local vote tracking states
  const [localVotes, setLocalVotes] = useState<Record<string, "up" | "down">>(
    {},
  );

  // Fix SSR: Tính toán số lượng rows cho textarea an toàn hơn khi render
  const [textareaRows, setTextareaRows] = useState(4);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerHeight < 650) {
      setTextareaRows(2);
    }
  }, [isModalOpen]);

  useEffect(() => {
    const savedVotes = localStorage.getItem("dha_voted_cards");
    if (savedVotes) {
      try {
        setLocalVotes(JSON.parse(savedVotes));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Real-time listener from Firebase
  useEffect(() => {
    const q = query(collection(db, "dha_cards"), orderBy("timestamp", "desc"));

    // Thêm { includeMetadataChanges: true } làm tham số thứ 2
    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fetchedCards = snapshot.docs.map((doc) => {
          const data = doc.data();

          return {
            id: doc.id,
            ...data,
            // Giữ an toàn: Nếu timestamp từ server chưa về kịp, lấy tạm thời gian hiện tại của client để không bị lỗi UI
            timestamp: data.timestamp || Timestamp.now(),
          };
        }) as FeedbackCard[];

        setCards(fetchedCards);
      },
    );

    return () => unsubscribe();
  }, []);

  // Đóng Custom Dropdown khi bấm ra ngoài vùng chọn
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 🎯 Lọc danh sách nhân viên trong Dropdown dựa trên ô Tìm kiếm
  const filteredEmployees = useMemo(() => {
    return EMPLOYEES.filter(
      (emp) =>
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.id.includes(searchTerm),
    );
  }, [searchTerm]);

  // Lấy nhãn hiển thị cho nhân viên đang chọn
  const selectedEmployeeLabel = useMemo(() => {
    const emp = EMPLOYEES.find((e) => e.id === toUser);
    return emp ? `${emp.name} (#${emp.id})` : "-- Chọn thành viên DHA --";
  }, [toUser]);

  // 🎯 Dynamic Labels & Colors config cấu hình theo Tính chất thẻ (Khen vs Góp ý)
  const contentConfig = useMemo(() => {
    if (cardType === "khen") {
      return {
        modalTitle: "APPRECIATION CARD",
        titleLabel: "Tiêu đề lời khen / Sự kiện tích cực",
        titlePlaceholder:
          "Ví dụ: Support nhiệt tình, Cứu nguy tiến độ, Ý tưởng xuất sắc...",
        contentLabel: "Lời nhắn chi tiết gửi tới đồng nghiệp",
        contentPlaceholder:
          "Hãy viết những lời tốt đẹp nhất gửi tới đồng nghiệp của bạn nhé...",
        submitText: "Gửi lời khen ngợi 💖",
        themeColor: "bg-[#e11d48] hover:bg-[#be123c]",
      };
    } else {
      return {
        modalTitle: "FEEDBACK CARD",
        titleLabel: "Vấn đề cần góp ý (Tiêu đề tóm tắt)",
        titlePlaceholder:
          "Ví dụ: Tính hiệu quả của meeting, Chậm tiến độ workflow...",
        contentLabel: "Mô tả chi tiết góc khuất & Đề xuất giải pháp",
        contentPlaceholder:
          "Mô tả chi tiết sự kiện cụ thể và đề xuất giải pháp cải tiến để đổi mới cách làm việc...",
        submitText: "Gửi ẩn danh lên Board 🚀",
        themeColor: "bg-slate-900 hover:bg-slate-800",
      };
    }
  }, [cardType]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleOpenModal = () => {
    const randomCode = Math.floor(10000 + Math.random() * 90000).toString();
    setCurrentAnonCode(randomCode);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setToUser("");
    setTitle("");
    setContent("");
    setCardType("khen");
    setSelectedTag("Workflow");
    setSearchTerm("");
    setIsSearchOpen(false);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!toUser || !content.trim()) return;

    setIsSubmitting(true);
    try {
      const selectedEmp = EMPLOYEES.find((emp) => emp.id === toUser);
      if (!selectedEmp) return;

      // FIX: Xử lý chuỗi để giữ nguyên ký tự xuống dòng chuẩn chỉnh
      const formattedContent = content
        .trim() // Xóa khoảng trắng thừa ở đầu/cuối chuỗi
        .replace(/\r?\n/g, "\n"); // Đồng bộ hóa mọi ký tự xuống dòng về dạng \n

      await addDoc(collection(db, "dha_cards"), {
        to_user_id: selectedEmp.id,
        to_user_name: selectedEmp.name,
        to_user_dept: "DHA Member",
        title: title.trim(),
        content: formattedContent, // Gửi chuỗi đã được format lên Firebase
        type: cardType,
        tag: selectedTag,
        votes: 0,
        anonymous_sender_code: `Anonymous DHA ${currentAnonCode}`,
        timestamp: serverTimestamp(),
      });

      handleCloseModal();
      showToast(
        "Bắn Feedback thành công! Lời nhắn của bạn đã được đưa lên hệ thống.",
      );
    } catch (error) {
      console.error("Lỗi khi gửi thẻ:", error);
      showToast("Có lỗi xảy ra. Vui lòng kiểm tra lại kết nối.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (
    cardId: string,
    currentVotes: number,
    voteType: "up" | "down",
  ) => {
    const cardRef = doc(db, "dha_cards", cardId);
    const existingVote = localVotes[cardId];
    let newVotes = currentVotes;
    let updatedLocalVotes = { ...localVotes };

    if (!existingVote) {
      newVotes = voteType === "up" ? currentVotes + 1 : currentVotes - 1;
      updatedLocalVotes[cardId] = voteType;
    } else if (existingVote === voteType) {
      newVotes = voteType === "up" ? currentVotes - 1 : currentVotes + 1;
      delete updatedLocalVotes[cardId];
    } else {
      newVotes = voteType === "up" ? currentVotes + 2 : currentVotes - 2;
      updatedLocalVotes[cardId] = voteType;
    }

    setLocalVotes(updatedLocalVotes);
    localStorage.setItem("dha_voted_cards", JSON.stringify(updatedLocalVotes));

    try {
      await updateDoc(cardRef, { votes: newVotes });
    } catch (err) {
      console.error("Lỗi cập nhật vote:", err);
    }
  };

  const filteredCards = cards.filter((card) => {
    if (selectedTagFilter === "All") return true;
    return card.tag === selectedTagFilter;
  });

  const groupedColumns: Record<string, UserColumn> = {};
  filteredCards.forEach((card) => {
    if (!groupedColumns[card.to_user_id]) {
      groupedColumns[card.to_user_id] = {
        userId: card.to_user_id,
        userName: card.to_user_name,
        userDept: card.to_user_dept,
        cards: [],
      };
    }
    groupedColumns[card.to_user_id].cards.push(card);
  });

  const sortedColumns = Object.values(groupedColumns).sort(
    (a, b) => b.cards.length - a.cards.length,
  );

  return (
    <div
      className={`min-h-screen bg-[#fffbeb] text-slate-900 flex flex-col overflow-x-hidden ${inter.className}`}
    >
      {/* Header */}
      <header className="bg-white border-b-4 border-slate-900 px-4 sm:px-6 md:px-8 py-4 flex flex-col lg:flex-row gap-4 justify-between items-center z-10 shrink-0">
        <div className="flex items-center gap-3 w-full lg:w-auto">
          <div className="w-10 h-10 bg-[#0052cc] border-2 border-slate-900 rounded-full flex items-center justify-center text-white font-black text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shrink-0">
            dh
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
              DHA “Un”appreciation Hub
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-600 font-medium evaluation-text">
              Bảng đóng góp ý kiến mang tính xây dựng ẩn danh tuyệt đối
            </p>
          </div>
        </div>

        {/* Realtime Filters Block */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mr-1">
            <Filter className="w-3.5 h-3.5" /> FILTER:
          </div>

          {/* Nhóm button tags cuộn ngang nhẹ trên mobile nếu quá dài */}
          <div className="flex items-center gap-2 flex-wrap max-w-full">
            <button
              onClick={() => setSelectedTagFilter("All")}
              className={`px-3 py-1 text-xs font-bold rounded-md border-2 transition-all cursor-pointer ${
                selectedTagFilter === "All"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
              }`}
            >
              Tất cả
            </button>
            {AVAILABLE_TAGS.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTagFilter(tag)}
                className={`px-3 py-1 text-xs font-bold rounded-md border-2 transition-all cursor-pointer ${
                  selectedTagFilter === tag
                    ? "bg-indigo-600 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>

          <button
            onClick={handleOpenModal}
            className="w-full sm:w-auto sm:ml-4 justify-center bg-[#e11d48] hover:bg-[#be123c] text-white px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold border-2 border-slate-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] flex items-center gap-2 cursor-pointer mt-2 sm:mt-0"
          >
            <PenSquare className="w-4 h-4" />
            <span>Để lại lời nhắn</span>
          </button>
        </div>
      </header>

      {/* Kanban Board Layout */}
      <main className="flex-1 p-4 md:p-6 flex flex-col md:flex-row gap-5 overflow-y-auto md:overflow-x-auto items-stretch md:items-start md:h-[calc(100vh-80px)] scrollbar-thin">
        {sortedColumns.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 border-4 border-dashed border-slate-300 rounded-3xl bg-white/50 p-6 sm:p-10 max-w-2xl mx-auto my-6 md:my-10 text-center">
            <HelpCircle className="w-12 h-12 sm:w-16 sm:h-16 mb-4 text-slate-400 stroke-[1.5]" />
            <p className="font-bold text-base sm:text-lg">
              Không tìm thấy feedback nào phù hợp bộ lọc!
            </p>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Hãy nhấn nút bên trên để kích hoạt chiếc card đầu tiên.
            </p>
          </div>
        ) : (
          sortedColumns.map((col) => (
            <div
              key={col.userId}
              className="bg-white w-full md:min-w-[340px] md:max-w-[340px] rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,0.1)] shrink-0 overflow-hidden flex flex-col h-auto md:max-h-full"
            >
              {/* Header Cột */}
              <div className="p-4 flex justify-between items-center bg-slate-50 border-b-2 border-slate-900 shrink-0">
                <div className="flex flex-col min-w-0 pr-2">
                  <span className="font-extrabold text-slate-900 text-sm tracking-tight truncate">
                    {col.userName}
                  </span>
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider truncate">
                    {col.userDept}
                  </span>
                </div>
                <span className="bg-amber-300 text-slate-900 border border-slate-900 text-xs px-2.5 py-0.5 rounded-md font-black shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] shrink-0">
                  {col.cards.length} {col.cards.length > 1 ? "Cards" : "Card"}
                </span>
              </div>

              {/* Danh sách thẻ */}
              <div className="p-3 overflow-y-visible md:overflow-y-auto flex flex-col gap-4 scrollbar-none bg-[#fafafa]">
                {col.cards.map((card) => {
                  const isUpvoted = localVotes[card.id] === "up";
                  const isDownvoted = localVotes[card.id] === "down";

                  return (
                    <div
                      key={card.id}
                      className="rounded-xl p-4 border-2 border-slate-900 relative transition-all bg-white overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                    >
                      {/* Sub-header của từng Card */}
                      <div className="flex items-center justify-between mb-2 border-b border-dashed border-slate-200 pb-2">
                        <span className="text-[10px] font-extrabold bg-slate-100 text-slate-800 border border-slate-900 px-2 py-0.5 rounded shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]">
                          #{card.tag || "General"}
                        </span>
                        <div
                          className={`text-[9px] uppercase font-black px-2 py-0.5 rounded border ${
                            card.type === "khen"
                              ? "bg-pink-100 text-pink-700 border-pink-300"
                              : "bg-slate-100 text-slate-700 border-slate-300"
                          }`}
                        >
                          {card.type === "khen" ? "✨ Khen Ngợi" : "💡 Góp Ý"}
                        </div>
                      </div>

                      {/* Hiển thị tiêu đề bài viết nếu có */}
                      {card.title && (
                        <h4 className="text-xs font-black text-slate-900 mb-1.5 uppercase tracking-wide break-words line-clamp-2">
                          {card.title}
                        </h4>
                      )}

                      {/* Vùng nội dung lời nhắn */}
                      <div
                        className={`leading-relaxed mb-3 p-2.5 rounded-lg bg-[#fdfaf6] border border-orange-100 text-slate-800 break-words whitespace-pre-line ${
                          card.type === "khen"
                            ? `${dancingScript.className} text-base sm:text-lg text-[#1e3a8a] font-bold tracking-normal normal-case`
                            : "text-xs font-medium"
                        }`}
                      >
                        {card.content}
                      </div>

                      {/* Footer thông tin */}
                      <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-100 text-[11px] gap-2">
                        <span className="text-slate-500 font-medium flex items-center gap-1 min-w-0">
                          From:{" "}
                          <strong className="text-slate-700 truncate">
                            {card.anonymous_sender_code || "Ẩn danh 🕵️‍♂️"}
                          </strong>
                        </span>

                        <div className="flex items-center gap-1 bg-white border border-slate-900 rounded-md p-0.5 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] shrink-0">
                          <button
                            onClick={() =>
                              handleVote(card.id, card.votes || 0, "up")
                            }
                            className={`p-1 rounded-sm transition-colors cursor-pointer ${
                              isUpvoted
                                ? "bg-emerald-100 text-emerald-600"
                                : "text-slate-400 hover:text-slate-600"
                            }`}
                          >
                            <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>

                          <span
                            className={`px-1 font-black text-xs min-w-[12px] text-center ${
                              (card.votes || 0) > 0
                                ? "text-emerald-600"
                                : (card.votes || 0) < 0
                                  ? "text-rose-600"
                                  : "text-slate-600"
                            }`}
                          >
                            {card.votes || 0}
                          </span>

                          <button
                            onClick={() =>
                              handleVote(card.id, card.votes || 0, "down")
                            }
                            className={`p-1 rounded-sm transition-colors cursor-pointer ${
                              isDownvoted
                                ? "bg-rose-100 text-rose-600"
                                : "text-slate-400 hover:text-slate-600"
                            }`}
                          >
                            <ArrowDown className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </main>

      {/* Modal Form Điền Thông Tin */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 px-0 sm:px-4 transition-all">
          <div className="bg-[#fcf8f2] border-t-4 sm:border-4 border-slate-900 rounded-t-2xl sm:rounded-2xl w-full max-w-lg shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden flex flex-col max-h-[90vh] sm:max-h-none">
            {/* Header Modal */}
            <div className="bg-[#f5d6dd] px-4 sm:px-6 py-4 border-b-4 border-slate-900 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-white border border-slate-900 text-slate-800 px-2 py-0.5 rounded font-black uppercase tracking-widest shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]">
                  {contentConfig.modalTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="text-slate-700 hover:text-slate-900 transition-colors border-2 border-slate-900 bg-white rounded-md p-0.5 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto"
            >
              {/* Row Chọn Người Gửi & Người Nhận */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-3.5 rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                {/* From Component */}
                <div>
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1">
                    From
                  </label>
                  <div className="flex items-center gap-2 border-2 border-dashed border-slate-200 rounded-lg p-2 bg-slate-50">
                    <div className="w-7 h-7 rounded-full bg-slate-900 flex items-center justify-center text-white text-xs font-bold shrink-0">
                      🕵️‍♂️
                    </div>
                    <div className="flex flex-col leading-tight min-w-0">
                      <span className="text-xs font-black text-slate-800 truncate">
                        Anonymous DHA
                      </span>
                      <span className="text-[9px] text-indigo-600 font-bold font-mono">
                        #{currentAnonCode}
                      </span>
                    </div>
                  </div>
                </div>

                {/* To Component */}
                <div ref={dropdownRef} className="relative">
                  <label className="block text-[11px] font-black text-slate-500 uppercase tracking-wider mb-1">
                    To (Người nhận)
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(!isSearchOpen)}
                    className="w-full border-2 border-slate-900 rounded-lg p-2.5 text-xs font-bold bg-white cursor-pointer text-left flex justify-between items-center focus:outline-none"
                  >
                    <span className="truncate">{selectedEmployeeLabel}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-600 transition-transform ${isSearchOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {isSearchOpen && (
                    <div className="absolute z-30 w-full mt-1 bg-white border-2 border-slate-900 rounded-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                      <div className="p-2 border-b-2 border-slate-100 bg-slate-50 flex items-center gap-1.5">
                        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          placeholder="Tìm theo tên hoặc ID..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full bg-transparent text-xs font-semibold focus:outline-none"
                        />
                      </div>
                      <div className="max-h-32 sm:max-h-40 overflow-y-auto">
                        {filteredEmployees.length > 0 ? (
                          filteredEmployees.map((emp) => (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => {
                                setToUser(emp.id);
                                setIsSearchOpen(false);
                                setSearchTerm("");
                              }}
                              className={`w-full text-left px-3 py-2 text-xs font-bold hover:bg-amber-100 transition-colors ${toUser === emp.id ? "bg-amber-50 text-amber-900" : "text-slate-700"}`}
                            >
                              {emp.name}{" "}
                              <span className="text-[10px] text-slate-400 font-mono font-normal">
                                (#{emp.id})
                              </span>
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-xs text-slate-400 italic text-center">
                            Không tìm thấy thành viên
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <input type="hidden" required value={toUser} />
                </div>
              </div>

              {/* Card Phân Loại & Metadata Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    Tính Chất Thẻ
                  </label>
                  <select
                    required
                    value={cardType}
                    onChange={(e) => setCardType(e.target.value as CardType)}
                    className="w-full border-2 border-slate-900 rounded-lg p-2 text-xs font-bold bg-white focus:outline-none"
                  >
                    <option value="khen">❤️ Khen ngợi (Appreciation)</option>
                    <option value="gopy">💡 Góp ý ("Un"appreciation)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    Gắn Tag Phân Loại
                  </label>
                  <select
                    required
                    value={selectedTag}
                    onChange={(e) =>
                      setSelectedTag(e.target.value as FeedbackTag)
                    }
                    className="w-full border-2 border-slate-900 rounded-lg p-2 text-xs font-bold bg-white focus:outline-none"
                  >
                    {AVAILABLE_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        #{tag}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Form nhập nội dung */}
              <div className="space-y-3 bg-white p-4 rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    {contentConfig.titleLabel}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={contentConfig.titlePlaceholder}
                    className="w-full border-2 border-slate-200 rounded-lg p-2.5 text-xs font-bold bg-slate-50 focus:border-slate-900 focus:bg-white focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    {contentConfig.contentLabel}
                  </label>
                  <textarea
                    rows={textareaRows}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={contentConfig.contentPlaceholder}
                    className="w-full border-2 border-slate-200 rounded-lg p-2.5 text-xs font-semibold bg-slate-50 focus:border-slate-900 focus:bg-white focus:outline-none resize-none transition-all"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 justify-between items-center pt-2 border-t border-slate-200/60">
                <span className="text-[10px] text-slate-400 font-medium italic text-center sm:text-left order-2 sm:order-1">
                  * Hệ thống tự động bóc tách thông tin danh tính an toàn tuyệt
                  đối.
                </span>
                <div className="flex gap-2 w-full sm:w-auto justify-end order-1 sm:order-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    disabled={isSubmitting}
                    className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`border-2 border-slate-900 text-white px-5 py-2 rounded-xl text-xs font-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 cursor-pointer transition-all ${contentConfig.themeColor}`}
                  >
                    {isSubmitting ? "Đang gửi..." : contentConfig.submitText}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 animate-in slide-in-from-bottom-5 duration-300">
          <div className="bg-white border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-xl p-4 flex items-center justify-between sm:justify-start gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs font-bold text-slate-900">{toastMessage}</p>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-slate-900 ml-1 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
