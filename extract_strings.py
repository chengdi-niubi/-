
import struct

def extract_strings(filename, min_length=4):
    result = []
    with open(filename, 'rb') as f:
        data = f.read()
    
    current_str = ""
    for byte in data:
        if 32 &lt;= byte &lt;= 126:  # printable ASCII
            current_str += chr(byte)
        else:
            if len(current_str) &gt;= min_length:
                result.append(current_str)
            current_str = ""
    
    if len(current_str) &gt;= min_length:
        result.append(current_str)
    
    return result

# 提取并保存到文件
strings = extract_strings(r"C:\Users\61065\Desktop\基金\apk_decompiled\lib\arm64-v8a\libapp.so", min_length=4)

with open(r"C:\Users\61065\Desktop\基金\app_strings.txt", "w", encoding="utf-8") as f:
    for s in strings:
        f.write(s + "\n")

print(f"提取了 {len(strings)} 个字符串，已保存到 app_strings.txt")

# 搜索关键词
keywords = ["收益", "profit", "份额", "share", "成本", "cost", "净值", "nav", "涨跌幅", "change", "计算", "calc", "fund"]
print("\n=== 搜索结果 ===")
for s in strings:
    for keyword in keywords:
        if keyword in s.lower():
            print(s)
            break

