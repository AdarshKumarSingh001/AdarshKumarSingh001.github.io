`timescale 1ns/1ps
// ============================================================
// RV32I Single-Cycle Processor — Complete Synthesizable Core (RTL)
// Simulate: iverilog -o rv32i.out rv32i_single_cycle.v rv32i_tb.v && vvp rv32i.out
// ============================================================
module Single_Cycle_Top (
    input  wire        clk,
    input  wire        rst_n,
    output wire [31:0] pc_out,
    output wire [31:0] alu_result_out
);
    reg  [31:0] pc;
    reg  [31:0] imem [0:255];
    reg  [31:0] dmem [0:255];
    reg  [31:0] registers [0:31];

    wire [31:0] instr  = rst_n ? imem[pc[9:2]] : 32'h0;
    wire [6:0]  opcode = instr[6:0];
    wire [4:0]  rd     = instr[11:7];
    wire [2:0]  funct3 = instr[14:12];
    wire [4:0]  rs1    = instr[19:15];
    wire [4:0]  rs2    = instr[24:20];
    wire        funct7 = instr[30];

    // Main Decoder
    wire is_r  = (opcode == 7'b0110011);
    wire is_lw = (opcode == 7'b0000011);
    wire is_sw = (opcode == 7'b0100011);
    wire is_br = (opcode == 7'b1100011);

    wire reg_write  = is_r | is_lw;
    wire alu_src    = is_lw | is_sw;
    wire mem_write  = is_sw;
    wire result_src = is_lw;
    wire [1:0] alu_op = is_r ? 2'b10 : (is_br ? 2'b01 : 2'b00);

    // Immediate Generator (I, S, B types)
    wire [31:0] imm_i = {{20{instr[31]}}, instr[31:20]};
    wire [31:0] imm_s = {{20{instr[31]}}, instr[31:25], instr[11:7]};
    wire [31:0] imm_b = {{19{instr[31]}}, instr[31], instr[7], instr[30:25], instr[11:8], 1'b0};
    wire [31:0] imm_ext = is_sw ? imm_s : (is_br ? imm_b : imm_i);

    // ALU Decoder (concatenation = {op5, funct7})
    wire [1:0] concat = {opcode[5], funct7};
    wire [2:0] alu_ctrl =
        (alu_op == 2'b00) ? 3'b000 :
        (alu_op == 2'b01) ? 3'b001 :
        (alu_op == 2'b10 && funct3 == 3'b010) ? 3'b101 :
        (alu_op == 2'b10 && funct3 == 3'b110) ? 3'b011 :
        (alu_op == 2'b10 && funct3 == 3'b111) ? 3'b010 :
        (alu_op == 2'b10 && funct3 == 3'b000 && concat == 2'b11) ? 3'b001 :
        3'b000;

    wire [31:0] rd1 = registers[rs1];
    wire [31:0] rd2 = registers[rs2];
    wire [31:0] src_b = alu_src ? imm_ext : rd2;

    reg [31:0] alu_res;
    always @(*) begin
        case (alu_ctrl)
            3'b000: alu_res = rd1 + src_b;
            3'b001: alu_res = rd1 - src_b;
            3'b010: alu_res = rd1 & src_b;
            3'b011: alu_res = rd1 | src_b;
            3'b101: alu_res = ($signed(rd1) < $signed(src_b)) ? 32'd1 : 32'd0;
            default: alu_res = rd1 + src_b;
        endcase
    end

    wire        zero   = (alu_res == 32'd0);
    wire        pc_src = is_br & zero;
    wire [31:0] pc_next = pc_src ? (pc + imm_ext) : (pc + 32'd4);
    wire [31:0] read_data = dmem[alu_res[9:2]];
    wire [31:0] wb_data   = result_src ? read_data : alu_res;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            pc <= 32'd0;
        end else begin
            pc <= pc_next;
            if (mem_write) dmem[alu_res[9:2]] <= rd2;
            if (reg_write && rd != 5'd0) registers[rd] <= wb_data;
        end
    end

    assign pc_out         = pc;
    assign alu_result_out = alu_res;
endmodule
