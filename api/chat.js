module.exports = async function chatHandler(req, res) {
  return res.status(200).json({
    reply:
      "Tính năng Chat AI đã được tạm gỡ bỏ để tối ưu hóa tốc độ trang web.",
    disabled: true,
  });
};
